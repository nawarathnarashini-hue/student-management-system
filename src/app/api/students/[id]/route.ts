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
    include: { user: { select: { name: true, email: true } }, enrollments: { include: { course: true } } },
  });
  return student ? NextResponse.json(student) : apiError("Student not found", 404);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("Invalid student data");
  const data = parsed.data;
  try {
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
                  ...(data.email ? { email: data.email.trim().toLowerCase() } : {}),
                },
              },
            }
          : {}),
      },
      include: { user: { select: { name: true, email: true } }, enrollments: { include: { course: true } } },
    });
    return NextResponse.json(student);
  } catch (error) {
    console.error("Failed to update student", error);
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2002") {
        return apiError("A user or student with these details already exists", 409);
      }
      if (error.code === "P2025") return apiError("Student not found", 404);
    }
    return apiError("Unable to update student. Please try again.", 500);
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const { id } = await context.params;
  try {
    const student = await prisma.student.findUnique({
      where: { id },
      select: { userId: true },
    });
    if (!student) return apiError("Student not found", 404);
    await prisma.$transaction(async (transaction) => {
      await transaction.student.delete({ where: { id } });
      await transaction.user.delete({ where: { id: student.userId } });
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete student", error);
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return apiError("Student not found", 404);
    }
    return apiError("Unable to delete student. Please try again.", 500);
  }
}
