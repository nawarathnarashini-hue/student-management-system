import { NextRequest, NextResponse } from "next/server";
import { setAuthCookies, signAccessToken, signRefreshToken, verifyToken } from "@/lib/auth";
import { apiError } from "@/lib/api";

export async function POST(request: NextRequest) {
  const token = request.cookies.get("refresh_token")?.value;
  if (!token) return apiError("Refresh session expired", 401);
  try {
    const payload = await verifyToken(token);
    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken(payload),
      signRefreshToken(payload),
    ]);
    return setAuthCookies(
      NextResponse.json({ success: true }),
      accessToken,
      refreshToken,
    );
  } catch {
    return apiError("Refresh session expired", 401);
  }
}
