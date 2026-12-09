import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";

const courseSchema = z.object({
  code: z.string().trim().min(2),
  title: z.string().trim().min(2),
  description: z.string().trim().optional(),
  instructor: z.string().trim().min(2),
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

const listQuerySchema = z.object({
  search: z.string().trim().default(""),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  courseType: z.enum(["CORE", "ELECTIVE", "PRACTICAL", "ONLINE"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export async function GET(request: NextRequest) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const parsedQuery = listQuerySchema.safeParse({
    search: request.nextUrl.searchParams.get("search") ?? undefined,
    status: request.nextUrl.searchParams.get("status") === "ALL"
      ? undefined
      : request.nextUrl.searchParams.get("status") ?? undefined,
    courseType: request.nextUrl.searchParams.get("courseType") === "ALL"
      ? undefined
      : request.nextUrl.searchParams.get("courseType") ?? undefined,
    page: request.nextUrl.searchParams.get("page") ?? undefined,
    pageSize: request.nextUrl.searchParams.get("pageSize") ?? undefined,
  });
  if (!parsedQuery.success) {
    return apiError(parsedQuery.error.issues[0]?.message ?? "Invalid course query");
  }
  const { search, status, courseType, page, pageSize } = parsedQuery.data;
  const where = {
    ...(status ? { status } : {}),
    ...(courseType ? { courseType } : {}),
    ...(search
      ? {
          OR: [
            { code: { contains: search, mode: "insensitive" as const } },
            { title: { contains: search, mode: "insensitive" as const } },
            { instructor: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    prisma.course.findMany({
      where,
      include: { _count: { select: { enrollments: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.course.count({ where }),
  ]);
  return NextResponse.json({ items, total, page, pageSize });
}

export async function POST(request: NextRequest) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const parsed = courseSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(parsed.error.issues[0]?.message ?? "Invalid course data");
  const data = parsed.data;
  const existing = await prisma.course.findUnique({ where: { code: data.code.toUpperCase() } });
  if (existing) return apiError("A course with this code already exists", 409);
  try {
    const course = await prisma.course.create({
      data: {
        code: data.code.toUpperCase(),
        title: data.title,
        description: data.description?.trim() || null,
        instructor: data.instructor,
        courseType: data.courseType ?? "CORE",
        credits: data.credits ?? 3,
        capacity: data.capacity ?? 30,
        status: data.status ?? "ACTIVE",
        startDate: data.startDate ? new Date(`${data.startDate}T00:00:00.000Z`) : null,
        endDate: data.endDate ? new Date(`${data.endDate}T00:00:00.000Z`) : null,
      },
    });
    return NextResponse.json(course, { status: 201 });
  } catch (error) {
    console.error("Failed to create course", error);
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return apiError("A course with this code already exists", 409);
    }
    return apiError("Unable to create course. Please try again.", 500);
  }
}
