import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";

const schema = z.object({
  code: z.string().trim().min(2).optional(),
  title: z.string().trim().min(2).optional(),
  description: z.string().trim().optional(),
  instructor: z.string().trim().min(2).optional(),
  courseType: z.enum(["CORE", "ELECTIVE", "PRACTICAL", "ONLINE"]).optional(),
  credits: z.coerce.number().int().min(1).max(12).optional(),
  capacity: z.coerce.number().int().min(1).max(500).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  startDate: z.iso.date().nullable().optional(),
  endDate: z.iso.date().nullable().optional(),
}).superRefine((data, context) => {
  if (data.startDate && data.endDate && data.startDate > data.endDate) {
    context.addIssue({ code: "custom", path: ["endDate"], message: "End date must be on or after the start date" });
  }
});

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  const course = await prisma.course.findUnique({
    where: { id },
    include: { _count: { select: { enrollments: true } } },
  });
  return course ? NextResponse.json(course) : apiError("Course not found", 404);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("Invalid course data");
  const data = parsed.data;
  try {
    const existing = await prisma.course.findUnique({
      where: { id },
      select: { startDate: true, endDate: true },
    });
    if (!existing) return apiError("Course not found", 404);
    const startDate = data.startDate !== undefined
      ? data.startDate
      : existing.startDate?.toISOString().slice(0, 10) ?? null;
    const endDate = data.endDate !== undefined
      ? data.endDate
      : existing.endDate?.toISOString().slice(0, 10) ?? null;
    if (startDate && endDate && startDate > endDate) {
      return apiError("End date must be on or after the start date");
    }

    const course = await prisma.course.update({
      where: { id },
      data: {
        ...(data.code ? { code: data.code.toUpperCase() } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description.trim() || null } : {}),
        ...(data.instructor !== undefined ? { instructor: data.instructor } : {}),
        ...(data.courseType !== undefined ? { courseType: data.courseType } : {}),
        ...(data.credits !== undefined ? { credits: data.credits } : {}),
        ...(data.capacity !== undefined ? { capacity: data.capacity } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.startDate !== undefined
          ? { startDate: data.startDate ? new Date(`${data.startDate}T00:00:00.000Z`) : null }
          : {}),
        ...(data.endDate !== undefined
          ? { endDate: data.endDate ? new Date(`${data.endDate}T00:00:00.000Z`) : null }
          : {}),
      },
    });
    return NextResponse.json(course);
  } catch (error) {
    console.error("Failed to update course", error);
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2002") return apiError("A course with this code already exists", 409);
      if (error.code === "P2025") return apiError("Course not found", 404);
    }
    return apiError("Unable to update course. Please try again.", 500);
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  try {
    await prisma.course.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete course", error);
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return apiError("Course not found", 404);
    }
    return apiError("Unable to delete course. Please try again.", 500);
  }
}
