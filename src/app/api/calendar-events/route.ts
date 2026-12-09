import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";

const categories = ["CLASS", "EXAM", "ASSIGNMENT", "MEETING", "HOLIDAY", "OTHER"] as const;

const eventSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().nullable().optional(),
  category: z.enum(categories).default("OTHER"),
  location: z.string().trim().max(160).nullable().optional(),
  startAt: z.iso.datetime({ offset: true }),
  endAt: z.iso.datetime({ offset: true }),
  courseId: z.string().trim().min(1).nullable().optional(),
}).superRefine((data, context) => {
  if (new Date(data.endAt) <= new Date(data.startAt)) {
    context.addIssue({ code: "custom", path: ["endAt"], message: "End time must be after start time" });
  }
});

const rangeSchema = z.object({
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
});

export async function GET(request: NextRequest) {
  const session = await requireRole(request, ["ADMIN", "STUDENT"]);
  if (!session) return apiError("Unauthorized", 401);

  const parsedRange = rangeSchema.safeParse({
    from: request.nextUrl.searchParams.get("from") ?? undefined,
    to: request.nextUrl.searchParams.get("to") ?? undefined,
  });
  if (!parsedRange.success) return apiError("Invalid calendar date range");
  const { from, to } = parsedRange.data;
  if (from && to && new Date(to) <= new Date(from)) {
    return apiError("The calendar end date must be after the start date");
  }

  const dateFilter = {
    ...(from ? { endAt: { gte: new Date(from) } } : {}),
    ...(to ? { startAt: { lt: new Date(to) } } : {}),
  };
  let where: Prisma.CalendarEventWhereInput = dateFilter;
  if (session.role === "STUDENT") {
    try {
      const student = await prisma.student.findUnique({
        where: { userId: session.sub },
        select: { enrollments: { select: { courseId: true } } },
      });
      if (!student) return apiError("Student profile not found", 404);
      const courseIds = student.enrollments.map((enrollment) => enrollment.courseId);
      where = {
        AND: [
          dateFilter,
          {
            OR: [
              { courseId: { in: courseIds } },
              { courseId: null, category: { in: ["HOLIDAY", "OTHER"] } },
            ],
          },
        ],
      };
    } catch (error) {
      console.error("Failed to load student calendar events", error);
      return apiError("Unable to load calendar events. Please try again.", 500);
    }
  }

  try {
    const events = await prisma.calendarEvent.findMany({
      where,
      include: { course: { select: { id: true, code: true, title: true } } },
      orderBy: { startAt: "asc" },
    });
    return NextResponse.json(events);
  } catch (error) {
    console.error("Failed to load calendar events", error);
    return apiError("Unable to load calendar events. Please try again.", 500);
  }
}

export async function POST(request: NextRequest) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const parsed = eventSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(parsed.error.issues[0]?.message ?? "Invalid event data");
  const data = parsed.data;

  try {
    if (data.courseId && !(await prisma.course.findUnique({ where: { id: data.courseId }, select: { id: true } }))) {
      return apiError("Course not found", 404);
    }
    const event = await prisma.calendarEvent.create({
      data: {
        title: data.title,
        description: data.description || null,
        category: data.category,
        location: data.location || null,
        startAt: new Date(data.startAt),
        endAt: new Date(data.endAt),
        courseId: data.courseId || null,
      },
      include: { course: { select: { id: true, code: true, title: true } } },
    });
    return NextResponse.json(event, { status: 201 });
  } catch (error) {
    console.error("Failed to create calendar event", error);
    if (error && typeof error === "object" && "code" in error && error.code === "P2003") {
      return apiError("Course not found", 404);
    }
    return apiError("Unable to create calendar event. Please try again.", 500);
  }
}
