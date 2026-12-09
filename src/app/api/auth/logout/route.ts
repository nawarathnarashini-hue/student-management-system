import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { clearAuthCookies, hashRefreshToken } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const token = request.cookies.get("refresh_token")?.value;
  if (token) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashRefreshToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  return clearAuthCookies(NextResponse.json({ success: true }));
}
