import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api";

export async function GET(request: NextRequest) {
  const session = await requireRole(request, ["ADMIN"]);
  if (!session) return apiError("Forbidden", 403);
  const [students, courses, enrollments, activeStudents] = await Promise.all([
    prisma.student.count(),
    prisma.course.count(),
    prisma.enrollment.count(),
    prisma.student.count({ where: { status: "ACTIVE" } }),
  ]);
  return NextResponse.json({ students, courses, enrollments, activeStudents });
}
