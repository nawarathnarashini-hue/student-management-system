import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";

const updateSchema = z.object({
  name: z.string().trim().min(2).optional(),
  phone: z.string().trim().nullable().optional(),
  address: z.string().trim().nullable().optional(),
});

export async function GET(request: NextRequest) {
  const session = await requireRole(request, ["STUDENT"]);
  if (!session) return apiError("Forbidden", 403);
  try {
    const student = await prisma.student.findUnique({
      where: { userId: session.sub },
      include: {
        user: { select: { name: true, email: true } },
        enrollments: { include: { course: true }, orderBy: { createdAt: "desc" } },
      },
    });
    return student ? NextResponse.json(student) : apiError("Profile not found", 404);
  } catch (error) {
    console.error("Failed to load student profile", error);
    return apiError("Unable to load your profile. Please try again.", 500);
  }
}

export async function PATCH(request: NextRequest) {
  const session = await requireRole(request, ["STUDENT"]);
  if (!session) return apiError("Forbidden", 403);
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("Invalid profile data");
  const data = parsed.data;
  try {
    const student = await prisma.student.update({
      where: { userId: session.sub },
      data: {
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.name ? { user: { update: { name: data.name } } } : {}),
      },
      include: {
        user: { select: { name: true, email: true } },
        enrollments: { include: { course: true }, orderBy: { createdAt: "desc" } },
      },
    });
    return NextResponse.json(student);
  } catch (error) {
    console.error("Failed to update student profile", error);
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return apiError("Student profile not found", 404);
    }
    return apiError("Unable to update your profile. Please try again.", 500);
  }
}
