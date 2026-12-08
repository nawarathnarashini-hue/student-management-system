import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";

const schema = z.object({
  studentId: z.string().min(1),
  courseId: z.string().min(1),
});

export async function POST(request: NextRequest) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("Student and course are required");
  const { studentId, courseId } = parsed.data;
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: { _count: { select: { enrollments: true } } },
  });
  if (!course) return apiError("Course not found", 404);
  if (course._count.enrollments >= course.capacity) return apiError("Course is at capacity", 409);
  const existing = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId, courseId } },
  });
  if (existing) return apiError("Student is already enrolled", 409);
  const enrollment = await prisma.enrollment.create({
    data: { studentId, courseId },
    include: { student: { include: { user: true } }, course: true },
  });
  return NextResponse.json(enrollment, { status: 201 });
}
