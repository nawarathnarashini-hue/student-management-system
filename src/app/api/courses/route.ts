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
});

export async function GET(request: NextRequest) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const search = request.nextUrl.searchParams.get("search")?.trim() ?? "";
  const status = request.nextUrl.searchParams.get("status");
  const courseType = request.nextUrl.searchParams.get("courseType");
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") ?? 1));
  const pageSize = Math.min(50, Math.max(1, Number(request.nextUrl.searchParams.get("pageSize") ?? 10)));
  const where = {
    ...(status && status !== "ALL" ? { status } : {}),
    ...(courseType && courseType !== "ALL"
      ? { courseType: courseType as "CORE" | "ELECTIVE" | "PRACTICAL" | "ONLINE" }
      : {}),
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
  const course = await prisma.course.create({
    data: {
      code: data.code.toUpperCase(),
      title: data.title,
      description: data.description,
      instructor: data.instructor,
      courseType: data.courseType ?? "CORE",
      credits: data.credits ?? 3,
      capacity: data.capacity ?? 30,
      status: data.status ?? "ACTIVE",
    },
  });
  return NextResponse.json(course, { status: 201 });
}
