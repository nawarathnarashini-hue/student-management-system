import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";

const updateSchema = z.object({
  name: z.string().trim().min(2).optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
});

export async function GET(request: NextRequest) {
  const session = await requireRole(request, ["STUDENT"]);
  if (!session) return apiError("Forbidden", 403);
  const student = await prisma.student.findUnique({
    where: { userId: session.sub },
    include: {
      user: true,
      enrollments: { include: { course: true }, orderBy: { createdAt: "desc" } },
    },
  });
  return student ? NextResponse.json(student) : apiError("Profile not found", 404);
}

export async function PATCH(request: NextRequest) {
  const session = await requireRole(request, ["STUDENT"]);
  if (!session) return apiError("Forbidden", 403);
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("Invalid profile data");
  const data = parsed.data;
  const student = await prisma.student.update({
    where: { userId: session.sub },
    data: {
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.address !== undefined ? { address: data.address } : {}),
      ...(data.name ? { user: { update: { name: data.name } } } : {}),
    },
    include: { user: true, enrollments: { include: { course: true } } },
  });
  return NextResponse.json(student);
}
