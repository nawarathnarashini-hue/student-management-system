import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api";
import { clearAuthCookies, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z
    .string()
    .min(12)
    .max(72)
    .regex(/[a-z]/, "New password must include a lowercase letter")
    .regex(/[A-Z]/, "New password must include an uppercase letter")
    .regex(/[0-9]/, "New password must include a number")
    .regex(/[^A-Za-z0-9]/, "New password must include a symbol"),
});

export async function POST(request: NextRequest) {
  const session = await requireRole(request, ["ADMIN"]);
  if (!session) return apiError("Forbidden", 403);

  const parsed = passwordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message ?? "Invalid password");
  }
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { id: true, password: true },
  });
  if (!user) return apiError("Account not found", 404);
  if (!(await bcrypt.compare(parsed.data.currentPassword, user.password))) {
    return apiError("Current password is incorrect", 400);
  }
  if (await bcrypt.compare(parsed.data.newPassword, user.password)) {
    return apiError("Choose a new password different from your current one");
  }

  const password = await bcrypt.hash(parsed.data.newPassword, 12);
  const now = new Date();
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { password } }),
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now },
    }),
  ]);
  return clearAuthCookies(NextResponse.json({ success: true }));
}
