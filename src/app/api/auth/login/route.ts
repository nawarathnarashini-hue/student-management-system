import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api";
import {
  REFRESH_TOKEN_TTL_MS,
  hashRefreshToken,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
} from "@/lib/auth";

const schema = z.object({
  email: z.email(),
  password: z.string().min(6),
});

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("Please enter a valid email and password.");

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    });
    if (!user || !(await bcrypt.compare(parsed.data.password, user.password))) {
      return apiError("Invalid email or password", 401);
    }

    const payload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken(payload),
      signRefreshToken(payload),
    ]);
    const now = new Date();
    await prisma.refreshToken.deleteMany({
      where: { userId: user.id, expiresAt: { lte: now } },
    });
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
      },
    });
    const response = NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
    return setAuthCookies(response, accessToken, refreshToken);
  } catch (error) {
    console.error("Login service failed:", error);
    return apiError("Sign-in service is temporarily unavailable. Verify the deployment database and migrations.", 503);
  }
}
