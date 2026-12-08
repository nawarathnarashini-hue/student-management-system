import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";

export async function GET(request: NextRequest) {
  const session = await requireRole(request, ["ADMIN", "STUDENT"]);
  if (!session) return apiError("Unauthorized", 401);
  return NextResponse.json({
    id: session.sub,
    email: session.email,
    name: session.name,
    role: session.role,
  });
}
