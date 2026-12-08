import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  try {
    await prisma.enrollment.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete enrollment", error);
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return apiError("Enrollment not found", 404);
    }
    return apiError("Unable to remove enrollment. Please try again.", 500);
  }
}
