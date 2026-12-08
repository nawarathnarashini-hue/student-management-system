import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  await prisma.enrollment.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
