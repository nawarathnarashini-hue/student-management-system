import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";

const updateSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: z.email().optional(),
  studentId: z.string().trim().min(2).optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "GRADUATED"]).optional(),
});

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  const student = await prisma.student.findUnique({
    where: { id },
    include: { user: true, enrollments: { include: { course: true } } },
  });
  return student ? NextResponse.json(student) : apiError("Student not found", 404);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("Invalid student data");
  const data = parsed.data;
  const student = await prisma.student.update({
    where: { id },
    data: {
      ...(data.studentId ? { studentId: data.studentId } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.address !== undefined ? { address: data.address } : {}),
      ...(data.status ? { status: data.status } : {}),
      ...(data.name || data.email
        ? {
            user: {
              update: {
                ...(data.name ? { name: data.name } : {}),
                ...(data.email ? { email: data.email.toLowerCase() } : {}),
              },
            },
          }
        : {}),
    },
    include: { user: true, enrollments: { include: { course: true } } },
  });
  return NextResponse.json(student);
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  await prisma.student.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
