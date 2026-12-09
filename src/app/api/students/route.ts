import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { strongPasswordSchema } from "@/lib/password";

const createSchema = z.object({
  name: z.string().trim().min(2),
  email: z.email(),
  password: strongPasswordSchema,
  studentId: z.string().trim().min(2),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "GRADUATED"]).optional(),
});

const listQuerySchema = z.object({
  search: z.string().trim().default(""),
  status: z.enum(["ACTIVE", "INACTIVE", "GRADUATED"]).optional(),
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
    page: request.nextUrl.searchParams.get("page") ?? undefined,
    pageSize: request.nextUrl.searchParams.get("pageSize") ?? undefined,
  });
  if (!parsedQuery.success) {
    return apiError(parsedQuery.error.issues[0]?.message ?? "Invalid student query");
  }
  const { search, status, page, pageSize } = parsedQuery.data;
  const where = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { studentId: { contains: search, mode: "insensitive" as const } },
            { user: { name: { contains: search, mode: "insensitive" as const } } },
            { user: { email: { contains: search, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    prisma.student.findMany({
      where,
      include: { user: { select: { name: true, email: true } }, enrollments: { include: { course: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.student.count({ where }),
  ]);
  return NextResponse.json({ items, total, page, pageSize });
}

export async function POST(request: NextRequest) {
  if (!(await requireRole(request, ["ADMIN"]))) return apiError("Forbidden", 403);
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(parsed.error.issues[0]?.message ?? "Invalid student data");

  const data = parsed.data;
  const email = data.email.trim().toLowerCase();
  const existing = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });
  if (existing) return apiError("A user with this email already exists", 409);
  const existingStudentId = await prisma.student.findUnique({
    where: { studentId: data.studentId },
  });
  if (existingStudentId) return apiError("A student with this Student ID already exists", 409);
  const password = await bcrypt.hash(data.password, 12);
  try {
    const student = await prisma.student.create({
      data: {
        studentId: data.studentId,
        phone: data.phone,
        address: data.address,
        status: data.status ?? "ACTIVE",
        user: {
          create: {
            name: data.name,
            email,
            password,
            role: "STUDENT",
          },
        },
      },
      include: { user: { select: { name: true, email: true } }, enrollments: { include: { course: true } } },
    });
    return NextResponse.json(student, { status: 201 });
  } catch (error) {
    console.error("Failed to create student", error);
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return apiError("A user or student with these details already exists", 409);
    }
    return apiError("Unable to create student. Please try again.", 500);
  }
}
