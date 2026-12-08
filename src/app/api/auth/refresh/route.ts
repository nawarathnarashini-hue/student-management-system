import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api";
import {
  type AuthPayload,
  REFRESH_TOKEN_TTL_MS,
  clearAuthCookies,
  hashRefreshToken,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  verifyToken,
} from "@/lib/auth";

export async function POST(request: NextRequest) {
  const token = request.cookies.get("refresh_token")?.value;
  if (!token) return clearAuthCookies(apiError("Refresh session expired", 401));

  let claims: AuthPayload;
  try {
    claims = await verifyToken(token);
  } catch {
    return clearAuthCookies(apiError("Refresh session expired", 401));
  }

  const tokenHash = hashRefreshToken(token);
  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
  });
  const now = new Date();
  if (
    !storedToken ||
    storedToken.userId !== claims.sub ||
    storedToken.revokedAt ||
    storedToken.expiresAt <= now
  ) {
    return clearAuthCookies(apiError("Refresh session expired", 401));
  }

  const user = await prisma.user.findUnique({
    where: { id: storedToken.userId },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!user) return clearAuthCookies(apiError("Refresh session expired", 401));

  const payload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
  const [accessToken, nextRefreshToken] = await Promise.all([
    signAccessToken(payload),
    signRefreshToken(payload),
  ]);
  const rotated = await prisma.$transaction(async (transaction) => {
    const result = await transaction.refreshToken.updateMany({
      where: {
        id: storedToken.id,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: { revokedAt: now },
    });
    if (result.count !== 1) return false;
    await transaction.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashRefreshToken(nextRefreshToken),
        expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
      },
    });
    return true;
  });
  if (!rotated) return clearAuthCookies(apiError("Refresh session expired", 401));

  return setAuthCookies(
    NextResponse.json({ success: true }),
    accessToken,
    nextRefreshToken,
  );
}
