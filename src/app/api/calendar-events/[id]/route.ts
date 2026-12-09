import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";

const categories = ["CLASS", "EXAM", "ASSIGNMENT", "MEETING", "HOLIDAY", "OTHER"] as const;

const updateSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().nullable().optional(),
  category: z.enum(categories).optional(),
  location: z.string().trim().max(160).nullable().optional(),
  startAt: z.iso.datetime({ offset: true }).optional(),
  endAt: z.iso.datetime({ offset: true }).optional(),
  courseId: z.string().trim().min(1).nullable().optional(),
});

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(parsed.error.issues[0]?.message ?? "Invalid event data");
  const data = parsed.data;

  try {
    const existing = await prisma.calendarEvent.findUnique({
      where: { id },
      select: { startAt: true, endAt: true },
    });
    if (!existing) return apiError("Calendar event not found", 404);
    const startAt = data.startAt ? new Date(data.startAt) : existing.startAt;
    const endAt = data.endAt ? new Date(data.endAt) : existing.endAt;
    if (endAt <= startAt) return apiError("End time must be after start time");
    if (data.courseId && !(await prisma.course.findUnique({ where: { id: data.courseId }, select: { id: true } }))) {
      return apiError("Course not found", 404);
    }

    const event = await prisma.calendarEvent.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.location !== undefined ? { location: data.location || null } : {}),
        ...(data.startAt !== undefined ? { startAt } : {}),
        ...(data.endAt !== undefined ? { endAt } : {}),
        ...(data.courseId !== undefined ? { courseId: data.courseId || null } : {}),
      },
      include: { course: { select: { id: true, code: true, title: true } } },
    });
    return NextResponse.json(event);
  } catch (error) {
    console.error("Failed to update calendar event", error);
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2025") return apiError("Calendar event not found", 404);
      if (error.code === "P2003") return apiError("Course not found", 404);
    }
    return apiError("Unable to update calendar event. Please try again.", 500);
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  try {
    await prisma.calendarEvent.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete calendar event", error);
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return apiError("Calendar event not found", 404);
    }
    return apiError("Unable to delete calendar event. Please try again.", 500);
  }
}
