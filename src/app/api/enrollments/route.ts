import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";

const schema = z.object({
  studentId: z.string().trim().min(1),
  courseId: z.string().trim().min(1),
});

const listQuerySchema = z.object({
  search: z.string().trim().default(""),
  studentId: z.string().trim().optional(),
  courseId: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export async function GET(request: NextRequest) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const parsedQuery = listQuerySchema.safeParse({
    search: request.nextUrl.searchParams.get("search") ?? undefined,
    studentId: request.nextUrl.searchParams.get("studentId") ?? undefined,
    courseId: request.nextUrl.searchParams.get("courseId") ?? undefined,
    page: request.nextUrl.searchParams.get("page") ?? undefined,
    pageSize: request.nextUrl.searchParams.get("pageSize") ?? undefined,
  });
  if (!parsedQuery.success) {
    return apiError(parsedQuery.error.issues[0]?.message ?? "Invalid enrollment query");
  }
  const { search, studentId, courseId, page, pageSize } = parsedQuery.data;
  const where = {
    ...(studentId ? { studentId } : {}),
    ...(courseId ? { courseId } : {}),
    ...(search
      ? {
          OR: [
            { student: { studentId: { contains: search, mode: "insensitive" as const } } },
            { student: { user: { name: { contains: search, mode: "insensitive" as const } } } },
            { student: { user: { email: { contains: search, mode: "insensitive" as const } } } },
            { course: { code: { contains: search, mode: "insensitive" as const } } },
            { course: { title: { contains: search, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    prisma.enrollment.findMany({
      where,
      include: { student: { include: { user: { select: { name: true, email: true } } } }, course: true },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.enrollment.count({ where }),
  ]);
  return NextResponse.json({ items, total, page, pageSize });
}

export async function POST(request: NextRequest) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("Student and course are required");
  const { studentId, courseId } = parsed.data;
  try {
    const [student, course] = await Promise.all([
      prisma.student.findUnique({ where: { id: studentId }, select: { id: true, status: true } }),
      prisma.course.findUnique({
        where: { id: courseId },
        include: { _count: { select: { enrollments: true } } },
      }),
    ]);
    if (!student) return apiError("Student not found", 404);
    if (!course) return apiError("Course not found", 404);
    if (student.status !== "ACTIVE") return apiError("Only active students can be enrolled", 409);
    if (course.status !== "ACTIVE") return apiError("Only active courses can accept enrollments", 409);
    const existing = await prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId, courseId } },
    });
    if (existing) return apiError("Student is already enrolled", 409);
    if (course._count.enrollments >= course.capacity) return apiError("Course is at capacity", 409);
    const enrollment = await prisma.enrollment.create({
      data: { studentId, courseId },
      include: { student: { include: { user: { select: { name: true, email: true } } } }, course: true },
    });
    return NextResponse.json(enrollment, { status: 201 });
  } catch (error) {
    console.error("Failed to create enrollment", error);
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2002") return apiError("Student is already enrolled in this course", 409);
      if (error.code === "P2003") return apiError("Student or course not found", 404);
    }
    return apiError("Unable to create enrollment. Please try again.", 500);
  }
}
