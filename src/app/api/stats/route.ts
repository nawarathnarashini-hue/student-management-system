import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api";

export async function GET(request: NextRequest) {
  const session = await requireRole(request, ["ADMIN"]);
  if (!session) return apiError("Forbidden", 403);
  const now = new Date();
  const trendStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const [students, courses, enrollments, activeStudents, recentStudents, recentEnrollments, enrollmentRows] = await Promise.all([
    prisma.student.count(),
    prisma.course.count(),
    prisma.enrollment.count(),
    prisma.student.count({ where: { status: "ACTIVE" } }),
    prisma.student.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        studentId: true,
        status: true,
        user: { select: { name: true, email: true } },
      },
    }),
    prisma.enrollment.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        createdAt: true,
        student: {
          select: { studentId: true, user: { select: { name: true } } },
        },
        course: { select: { code: true, title: true } },
      },
    }),
    prisma.$queryRaw<Array<{ month: Date; count: number }>>`
      SELECT date_trunc('month', "createdAt") AS month, COUNT(*)::int AS count
      FROM "Enrollment"
      WHERE "createdAt" >= ${trendStart}
      GROUP BY date_trunc('month', "createdAt")
      ORDER BY month
    `,
  ]);

  const enrollmentCounts = new Map(
    enrollmentRows.map(({ month, count }) => [
      `${month.getUTCFullYear()}-${month.getUTCMonth()}`,
      count,
    ]),
  );
  const enrollmentTrend = Array.from({ length: 6 }, (_, index) => {
    const month = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + index, 1),
    );
    return {
      label: new Intl.DateTimeFormat("en", {
        month: "short",
        timeZone: "UTC",
      }).format(month),
      count: enrollmentCounts.get(
        `${month.getUTCFullYear()}-${month.getUTCMonth()}`,
      ) ?? 0,
    };
  });

  return NextResponse.json({
    students,
    courses,
    enrollments,
    activeStudents,
    recentStudents,
    recentEnrollments,
    enrollmentTrend,
  });
}
