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
  const course = await prisma.course.update({
    where: { id },
    data: {
      ...data,
      ...(data.code ? { code: data.code.toUpperCase() } : {}),
    },
  });
  return NextResponse.json(course);
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  await prisma.course.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
