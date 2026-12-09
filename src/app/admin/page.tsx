"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3, BookOpen, CalendarDays, ClipboardList, GraduationCap, LayoutDashboard, LogOut,
  Menu, Pencil, Plus, Search, Settings, Users, Eye, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Student = {
  id: string;
  studentId: string;
  phone?: string | null;
  address?: string | null;
  createdAt: string;
  status: "ACTIVE" | "INACTIVE" | "GRADUATED";
  user: { name: string; email: string };
  enrollments: { id: string; courseId: string; course: { title: string; code: string } }[];
};

type Course = {
  id: string;
  code: string;
  title: string;
  description?: string;
  instructor: string;
  courseType: "CORE" | "ELECTIVE" | "PRACTICAL" | "ONLINE";
  credits: number;
  capacity: number;
  status: "ACTIVE" | "INACTIVE";
  startDate?: string | null;
  endDate?: string | null;
  _count?: { enrollments: number };
};

type Enrollment = {
  id: string;
  createdAt: string;
  studentId: string;
  courseId: string;
  student: { id: string; studentId: string; user: { name: string; email: string } };
  course: { id: string; code: string; title: string; credits: number };
};

function formatCourseDate(value?: string | null) {
  if (!value) return "Not set";
  return new Date(`${value.slice(0, 10)}T12:00:00.000Z`).toLocaleDateString("en-LK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Colombo",
  });
}

type DashboardStats = {
  students: number;
  courses: number;
  enrollments: number;
  activeStudents: number;
  recentStudents: Array<{
    id: string;
    studentId: string;
    status: string;
    user: { name: string; email: string };
  }>;
  recentEnrollments: Array<{
    id: string;
    createdAt: string;
    student: { studentId: string; user: { name: string } };
    course: { code: string; title: string };
  }>;
  enrollmentTrend: Array<{ label: string; count: number }>;
};

export default function AdminPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"dashboard" | "students" | "courses" | "enrollments">("dashboard");
  const [stats, setStats] = useState<DashboardStats>({
    students: 0,
    courses: 0,
    enrollments: 0,
    activeStudents: 0,
    recentStudents: [],
    recentEnrollments: [],
    enrollmentTrend: [],
  });
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [enrollmentTotal, setEnrollmentTotal] = useState(0);
  const [enrollmentStudents, setEnrollmentStudents] = useState<Student[]>([]);
  const [enrollmentCourses, setEnrollmentCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [modal, setModal] = useState<"student" | "course" | "enroll" | "edit-student" | "view-student" | "edit-course" | "view-course" | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [studentPage, setStudentPage] = useState(1);
  const [studentTotal, setStudentTotal] = useState(0);
  const [coursePage, setCoursePage] = useState(1);
  const [courseTotal, setCourseTotal] = useState(0);
  const [courseSearch, setCourseSearch] = useState("");
  const [courseStatus, setCourseStatus] = useState("ALL");
  const [courseType, setCourseType] = useState("ALL");
  const [enrollmentSearch, setEnrollmentSearch] = useState("");
  const [enrollmentStudentId, setEnrollmentStudentId] = useState("");
  const [enrollmentCourseId, setEnrollmentCourseId] = useState("");
  const [enrollmentPage, setEnrollmentPage] = useState(1);
  const [menuOpen, setMenuOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [studentFormError, setStudentFormError] = useState("");
  const [creatingStudent, setCreatingStudent] = useState(false);

  async function readJson(response: Response) {
    const text = await response.text();
    if (!text) {
      return {} as { error?: string };
    }
    try {
      return JSON.parse(text) as { error?: string };
    } catch {
      return {
        error: "The server returned an unexpected response. Please try again.",
      };
    }
  }

  function courseImage(course: Course) {
    if (/CS|COMPUT|SOFTWARE/i.test(`${course.code} ${course.title}`)) return "/course-cs.svg";
    if (/BUSINESS|MANAGEMENT|MARKETING/i.test(`${course.code} ${course.title}`)) return "/course-business.svg";
    return "/course-language.svg";
  }

  const load = useCallback(async () => {
    const [statsRes, studentsRes, coursesRes, enrollmentsRes, enrollmentStudentsRes, enrollmentCoursesRes] = await Promise.all([
      fetch("/api/stats"),
      fetch(`/api/students?search=${encodeURIComponent(search)}&status=${status}&page=${studentPage}&pageSize=10`),
      fetch(`/api/courses?search=${encodeURIComponent(courseSearch)}&status=${courseStatus}&courseType=${courseType}&page=${coursePage}&pageSize=9`),
      tab === "enrollments"
        ? fetch(`/api/enrollments?search=${encodeURIComponent(enrollmentSearch)}&studentId=${encodeURIComponent(enrollmentStudentId)}&courseId=${encodeURIComponent(enrollmentCourseId)}&page=${enrollmentPage}&pageSize=10`)
        : Promise.resolve(null),
      tab === "enrollments" || modal === "enroll"
        ? fetch("/api/students?status=ALL&page=1&pageSize=50")
        : Promise.resolve(null),
      tab === "enrollments" || modal === "enroll"
        ? fetch("/api/courses?status=ALL&courseType=ALL&page=1&pageSize=50")
        : Promise.resolve(null),
    ]);
    if ([statsRes.status, studentsRes.status, coursesRes.status, enrollmentsRes?.status, enrollmentStudentsRes?.status, enrollmentCoursesRes?.status].includes(401)) {
      router.replace("/");
      return;
    }
    if (statsRes.ok) setStats(await statsRes.json());
    if (studentsRes.ok) {
      const data = await studentsRes.json();
      setStudents(data.items);
      setStudentTotal(data.total);
    }
    if (coursesRes.ok) {
      const data = await coursesRes.json();
      setCourses(data.items);
      setCourseTotal(data.total);
    }
    if (enrollmentsRes?.ok) {
      const data = await enrollmentsRes.json();
      setEnrollments(data.items);
      setEnrollmentTotal(data.total);
    }
    if (enrollmentStudentsRes?.ok) {
      const data = await enrollmentStudentsRes.json();
      setEnrollmentStudents(data.items);
    }
    if (enrollmentCoursesRes?.ok) {
      const data = await enrollmentCoursesRes.json();
      setEnrollmentCourses(data.items);
    }
  }, [
    coursePage,
    courseSearch,
    courseStatus,
    courseType,
    enrollmentCourseId,
    enrollmentPage,
    enrollmentSearch,
    enrollmentStudentId,
    modal,
    router,
    search,
    status,
    studentPage,
    tab,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 250);
    return () => clearTimeout(timer);
  }, [load]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
  }

  function openStudentModal() {
    setStudentFormError("");
    setMessage("");
    setModal("student");
  }

  async function deleteStudent(id: string) {
    if (!confirm("Delete this student? This action cannot be undone.")) return;
    const response = await fetch(`/api/students/${id}`, { method: "DELETE" });
    const data = await readJson(response);
    if (!response.ok) {
      setMessage(data.error ?? "Unable to delete student.");
      return;
    }
    setMessage("Student deleted");
    load();
  }

  async function deleteCourse(id: string) {
    if (!confirm("Delete this course and its enrollments? This action cannot be undone.")) return;
    const response = await fetch(`/api/courses/${id}`, { method: "DELETE" });
    const data = await readJson(response);
    if (!response.ok) {
      setMessage(data.error ?? "Unable to delete course.");
      return;
    }
    setMessage("Course deleted");
    load();
  }

  async function createStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== form.get("confirmPassword")) {
      setStudentFormError("The password and confirmation do not match.");
      return;
    }

    setStudentFormError("");
    setCreatingStudent(true);
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          password,
          studentId: form.get("studentId"),
          phone: form.get("phone"),
          address: form.get("address"),
          status: form.get("status"),
        }),
      });
      const data = await readJson(res);
      if (!res.ok) {
        setStudentFormError(data.error ?? "Unable to create the student. Please try again.");
        return;
      }
      setModal(null);
      setMessage("Student account created successfully.");
      load();
    } catch {
      setStudentFormError("Unable to connect to the server. Please try again.");
    } finally {
      setCreatingStudent(false);
    }
  }

  async function createCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const res = await fetch("/api/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: form.get("code"), title: form.get("title"), instructor: form.get("instructor"),
        courseType: form.get("courseType"), credits: form.get("credits"), capacity: form.get("capacity"), description: form.get("description"),
        startDate: form.get("startDate") || null, endDate: form.get("endDate") || null,
        status: "ACTIVE",
      }),
    });
    const data = await readJson(res);
    if (!res.ok) { setMessage(data.error ?? "Unable to complete the course request."); return; }
    setModal(null);
    setMessage("Course created");
    load();
  }

  async function updateStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStudent) return;
    const form = new FormData(event.currentTarget);
    const res = await fetch(`/api/students/${selectedStudent.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        email: form.get("email"),
        studentId: form.get("studentId"),
        phone: form.get("phone"),
        address: form.get("address"),
        status: form.get("status"),
      }),
    });
    const data = await readJson(res);
    if (!res.ok) { setMessage(data.error ?? "Unable to update student."); return; }
    setModal(null);
    setSelectedStudent(null);
    setMessage("Student updated");
    load();
  }

  async function updateCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCourse) return;
    const form = new FormData(event.currentTarget);
    const res = await fetch(`/api/courses/${selectedCourse.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: form.get("code"),
        title: form.get("title"),
        instructor: form.get("instructor"),
        courseType: form.get("courseType"),
        credits: form.get("credits"),
        capacity: form.get("capacity"),
        description: form.get("description"),
        status: form.get("status"),
        startDate: form.get("startDate") || null,
        endDate: form.get("endDate") || null,
      }),
    });
    const data = await readJson(res);
    if (!res.ok) { setMessage(data.error ?? "Unable to update course."); return; }
    setModal(null);
    setSelectedCourse(null);
    setMessage("Course updated");
    load();
  }

  async function enroll(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const studentId = String(form.get("studentId") ?? "");
    const courseId = String(form.get("courseId") ?? "");
    const selectedStudent = enrollmentStudents.find((student) => student.id === studentId);
    if (selectedStudent?.enrollments.some((item) => item.courseId === courseId)) {
      setMessage("This student is already enrolled in the selected course.");
      return;
    }
    const res = await fetch("/api/enrollments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, courseId }),
    });
    const data = await readJson(res);
    if (!res.ok) { setMessage(data.error ?? "Unable to complete the enrollment request."); return; }
    setModal(null);
    setMessage("Enrollment completed");
    load();
  }

  async function deleteEnrollment(enrollment: Enrollment) {
    if (!confirm(`Remove ${enrollment.student.user.name} from ${enrollment.course.title}?`)) return;
    const response = await fetch(`/api/enrollments/${enrollment.id}`, { method: "DELETE" });
    const data = await readJson(response);
    if (!response.ok) {
      setMessage(data.error ?? "Unable to remove enrollment.");
      return;
    }
    setMessage("Enrollment removed");
    load();
  }

  const nav = [
    { id: "dashboard" as const, label: "Overview", icon: LayoutDashboard },
    { id: "students" as const, label: "Students", icon: Users },
    { id: "courses" as const, label: "Courses", icon: BookOpen },
    { id: "enrollments" as const, label: "Enrollments", icon: ClipboardList },
    { id: "calendar" as const, label: "Calendar", icon: CalendarDays },
  ];
  const statCards: Array<{ label: string; value: number; icon: LucideIcon; style: string }> = [
    { label: "Total students", value: stats.students, icon: Users, style: "bg-blue-50 text-blue-600" },
    { label: "Active students", value: stats.activeStudents, icon: GraduationCap, style: "bg-emerald-50 text-emerald-600" },
    { label: "Total courses", value: stats.courses, icon: BookOpen, style: "bg-violet-50 text-violet-600" },
    { label: "Enrollments", value: stats.enrollments, icon: BarChart3, style: "bg-orange-50 text-orange-600" },
  ];
  const maxEnrollmentCount = Math.max(
    1,
    ...stats.enrollmentTrend.map((month) => month.count),
  );

  return (
    <main className="min-h-screen bg-[#f4f7fb] text-slate-900">
      {menuOpen && <button aria-label="Close menu" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col bg-[#071a3d] px-4 py-6 text-white transition-transform lg:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="mb-9 flex items-center gap-3 px-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-500"><GraduationCap size={22} /></div>
          <div><p className="font-bold">EduCore</p><p className="text-[11px] text-blue-200">Administration</p></div>
        </div>
        <nav className="space-y-1">
          {nav.map((item) => (
            <button key={item.id} onClick={() => { setMenuOpen(false); if (item.id === "calendar") router.push("/calendar"); else setTab(item.id); }} className={`flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm transition ${tab === item.id ? "bg-blue-500 text-white" : "text-blue-100/70 hover:bg-white/5 hover:text-white"}`}>
              <item.icon size={18} />{item.label}
            </button>
          ))}
          <a href="/admin/settings" onClick={() => setMenuOpen(false)} className="flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-blue-100/70 transition hover:bg-white/5 hover:text-white">
            <Settings size={18} />Settings
          </a>
        </nav>
        <button onClick={logout} className="mt-auto flex h-11 items-center gap-3 rounded-lg px-3 text-sm text-blue-100/70 hover:bg-white/5 hover:text-white"><LogOut size={18} />Sign out</button>
      </aside>

      <section className="lg:ml-[248px]">
        <header className="flex h-[72px] items-center justify-between border-b border-slate-200 bg-white px-5 lg:px-8">
          <button onClick={() => setMenuOpen(true)} className="grid h-10 w-10 place-items-center rounded-lg border lg:hidden"><Menu size={20} /></button>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Admin workspace</p><p className="font-semibold">{tab === "dashboard" ? "Overview" : tab === "students" ? "Student directory" : tab === "courses" ? "Course catalog" : "Enrollment management"}</p></div>
          <div className="grid h-9 w-9 place-items-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">A</div>
        </header>

        <div className="p-5 lg:p-8">
          {message && <div className="mb-5 flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-700"><span>{message}</span><button onClick={() => setMessage("")}><X size={16} /></button></div>}

          {tab === "dashboard" && (
            <>
              <div className="mb-6 flex items-end justify-between"><div><h1 className="text-2xl font-bold">Good day, Administrator</h1><p className="mt-1 text-sm text-slate-500">Here is what is happening across your institution.</p></div></div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {statCards.map(({ label, value, icon: Icon, style }) => (
                  <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className={`mb-5 grid h-10 w-10 place-items-center rounded-xl ${style}`}><Icon size={20} /></div>
                    <p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-3xl font-bold">{value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 grid gap-6 xl:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="mb-5 flex items-center justify-between"><h2 className="font-bold">Recent students</h2><button onClick={() => setTab("students")} className="text-sm font-semibold text-blue-600">View all</button></div>
                  {stats.recentStudents.map((student) => <div key={student.id} className="flex items-center border-t border-slate-100 py-3 first:border-0"><div className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-sm font-bold">{student.user.name[0]}</div><div className="ml-3 min-w-0"><p className="truncate text-sm font-semibold">{student.user.name}</p><p className="text-xs text-slate-400">{student.studentId}</p></div><span className="ml-auto text-xs text-slate-500">{student.status}</span></div>)}
                  {!stats.recentStudents.length && <p className="py-8 text-center text-sm text-slate-400">No students yet</p>}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="mb-5 flex items-center justify-between"><div><h2 className="font-bold">Enrollment activity</h2><p className="mt-1 text-xs text-slate-400">New enrollments over the last 6 months</p></div><span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">Monthly</span></div>
                  <div className="flex h-40 items-end gap-3 border-b border-slate-100 px-2">
                    {stats.enrollmentTrend.map((month) => {
                      const height = month.count === 0 ? 4 : Math.max(12, (month.count / maxEnrollmentCount) * 100);
                      return <div key={month.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2"><span className="text-[11px] font-semibold text-slate-500">{month.count}</span><div className="w-full max-w-10 rounded-t-md bg-blue-500 transition-all" style={{ height: `${height}%` }} title={`${month.label}: ${month.count} enrollments`} /><span className="pb-2 text-[11px] text-slate-400">{month.label}</span></div>;
                    })}
                  </div>
                </div>
              </div>
              <div className="mt-6 grid gap-6 xl:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="mb-4 flex items-center justify-between"><div><h2 className="font-bold">Recent enrollments</h2><p className="mt-1 text-xs text-slate-400">Latest course registrations</p></div><button onClick={() => setTab("enrollments")} className="text-sm font-semibold text-blue-600">View all</button></div>
                  {stats.recentEnrollments.map((enrollment) => <div key={enrollment.id} className="flex items-center gap-3 border-t border-slate-100 py-3 first:border-0"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">{enrollment.student.user.name.slice(0, 1)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{enrollment.student.user.name}</p><p className="truncate text-xs text-slate-400">{enrollment.course.code} · {enrollment.course.title}</p></div><time className="shrink-0 text-xs text-slate-400">{new Date(enrollment.createdAt).toLocaleDateString("en-LK", { day: "numeric", month: "short", timeZone: "Asia/Colombo" })}</time></div>)}
                  {!stats.recentEnrollments.length && <p className="py-8 text-center text-sm text-slate-400">No enrollments yet</p>}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-bold">Quick actions</h2><div className="mt-5 grid gap-3"><button onClick={openStudentModal} className="flex h-12 items-center gap-3 rounded-xl border border-slate-200 px-4 text-sm font-semibold hover:border-blue-300"><Plus size={18} className="text-blue-600" />Add new student</button><button onClick={() => setModal("course")} className="flex h-12 items-center gap-3 rounded-xl border border-slate-200 px-4 text-sm font-semibold hover:border-blue-300"><Plus size={18} className="text-blue-600" />Create course</button><button onClick={() => setModal("enroll")} className="flex h-12 items-center gap-3 rounded-xl border border-slate-200 px-4 text-sm font-semibold hover:border-blue-300"><GraduationCap size={18} className="text-blue-600" />Enroll student</button></div></div>
              </div>
            </>
          )}

          {tab === "students" && (
            <><div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h1 className="text-2xl font-bold">Students</h1><p className="mt-1 text-sm text-slate-500">{studentTotal} records found</p></div><button onClick={openStudentModal} className="flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white"><Plus size={17} />Add student</button></div>
              <div className="mb-4 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} /><input value={search} onChange={(e) => { setStudentPage(1); setSearch(e.target.value); }} placeholder="Search name, email or ID" className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-blue-500" /></div><select value={status} onChange={(e) => { setStudentPage(1); setStatus(e.target.value); }} className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm"><option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option><option value="GRADUATED">Graduated</option></select></div>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-4">Student</th>
                        <th className="px-5 py-4">ID</th>
                        <th className="px-5 py-4">Status</th>
                        <th className="px-5 py-4">Courses</th>
                        <th className="px-5 py-4">Added</th>
                        <th className="px-5 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((student) => (
                        <tr key={student.id} className="border-b border-slate-100 last:border-0">
                          <td className="px-5 py-4"><p className="font-semibold">{student.user.name}</p><p className="mt-0.5 text-xs text-slate-400">{student.user.email}</p></td>
                          <td className="px-5 py-4 text-slate-600">{student.studentId}</td>
                          <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${student.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{student.status}</span></td>
                          <td className="px-5 py-4 text-slate-600">{student.enrollments.length}</td>
                          <td className="px-5 py-4 text-slate-500">{new Date(student.createdAt).toLocaleDateString("en-LK", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Colombo" })}</td>
                          <td className="px-5 py-4"><div className="flex justify-end gap-2"><button title="View" onClick={() => { setSelectedStudent(student); setModal("view-student"); }} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:text-blue-600"><Eye size={15} /></button><button title="Edit" onClick={() => { setSelectedStudent(student); setModal("edit-student"); }} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:text-blue-600"><Pencil size={15} /></button><button title="Delete" onClick={() => deleteStudent(student.id)} className="grid h-8 w-8 place-items-center rounded-lg border border-red-100 text-red-500 hover:bg-red-50"><X size={15} /></button></div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!students.length && <p className="py-12 text-center text-sm text-slate-400">No students match your filters</p>}
                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4 text-sm"><span className="text-slate-500">Page {studentPage} of {Math.max(1, Math.ceil(studentTotal / 10))}</span><div className="flex gap-2"><button disabled={studentPage === 1} onClick={() => setStudentPage((page) => page - 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Previous</button><button disabled={studentPage >= Math.ceil(studentTotal / 10)} onClick={() => setStudentPage((page) => page + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Next</button></div></div>
              </div>
            </>
          )}

          {tab === "courses" && (
            <><div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h1 className="text-2xl font-bold">Courses</h1><p className="mt-1 text-sm text-slate-500">{courseTotal} courses</p></div><div className="flex gap-2"><button onClick={() => setModal("enroll")} className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold"><GraduationCap size={17} />Enroll</button><button onClick={() => setModal("course")} className="flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white"><Plus size={17} />Add course</button></div></div>
              <div className="mb-4 grid gap-3 md:grid-cols-[1fr_180px_180px]"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} /><input value={courseSearch} onChange={(e) => { setCoursePage(1); setCourseSearch(e.target.value); }} placeholder="Search code, title or instructor" className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-blue-500" /></div><select value={courseStatus} onChange={(e) => { setCoursePage(1); setCourseStatus(e.target.value); }} className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm"><option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select><select value={courseType} onChange={(e) => { setCoursePage(1); setCourseType(e.target.value); }} className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm"><option value="ALL">All types</option><option value="CORE">Core</option><option value="ELECTIVE">Elective</option><option value="PRACTICAL">Practical</option><option value="ONLINE">Online</option></select></div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {courses.map((course) => (
                  <article key={course.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
                    <img src={courseImage(course)} alt="" className="h-36 w-full object-cover" />
                    <div className="p-5">
                      <div className="flex items-start justify-between">
                        <div><p className="text-xs font-bold text-blue-600">{course.code}</p><h2 className="mt-1 font-bold">{course.title}</h2></div>
                        <div className="flex gap-1">
                          <button title="View" onClick={() => { setSelectedCourse(course); setModal("view-course"); }} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:text-blue-600"><Eye size={15} /></button>
                          <button title="Edit" onClick={() => { setSelectedCourse(course); setModal("edit-course"); }} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:text-blue-600"><Pencil size={15} /></button>
                          <button title="Delete" onClick={() => deleteCourse(course.id)} className="grid h-8 w-8 place-items-center rounded-lg border border-red-100 text-red-500 hover:bg-red-50"><X size={15} /></button>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">{course.courseType ?? "CORE"}</span>
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${course.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{course.status}</span>
                      </div>
                      <p className="mt-3 text-sm text-slate-500">{course.instructor} · {course.credits} credits</p>
                      {course.description && <p className="mt-2 line-clamp-2 text-sm text-slate-500">{course.description}</p>}
                      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
                        <p>Starts <span className="mt-1 block font-medium text-slate-700">{formatCourseDate(course.startDate)}</span></p>
                        <p>Ends <span className="mt-1 block font-medium text-slate-700">{formatCourseDate(course.endDate)}</span></p>
                      </div>
                      <div className="mt-4 text-sm text-slate-500"><span className="font-semibold text-slate-800">{course._count?.enrollments ?? 0}</span> / {course.capacity} enrolled</div>
                    </div>
                  </article>
                ))}
              </div>
              {!courses.length && <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-400">No courses match your filters</div>}
              <div className="mt-5 flex items-center justify-between text-sm"><span className="text-slate-500">Page {coursePage} of {Math.max(1, Math.ceil(courseTotal / 9))}</span><div className="flex gap-2"><button disabled={coursePage === 1} onClick={() => setCoursePage((page) => page - 1)} className="rounded-lg border bg-white px-3 py-2 disabled:opacity-40">Previous</button><button disabled={coursePage >= Math.ceil(courseTotal / 9)} onClick={() => setCoursePage((page) => page + 1)} className="rounded-lg border bg-white px-3 py-2 disabled:opacity-40">Next</button></div></div>
            </>
          )}

          {tab === "enrollments" && (
            <>
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div><h1 className="text-2xl font-bold">Enrollments</h1><p className="mt-1 text-sm text-slate-500">{enrollmentTotal} records found</p></div>
                <button onClick={() => setModal("enroll")} className="flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white"><Plus size={17} />Enroll student</button>
              </div>
              <div className="mb-4 grid gap-3 md:grid-cols-[1fr_220px_220px]">
                <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} /><input value={enrollmentSearch} onChange={(event) => { setEnrollmentPage(1); setEnrollmentSearch(event.target.value); }} placeholder="Search student, course or ID" className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-blue-500" /></div>
                <select value={enrollmentStudentId} onChange={(event) => { setEnrollmentPage(1); setEnrollmentStudentId(event.target.value); }} className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm"><option value="">All students</option>{enrollmentStudents.map((student) => <option key={student.id} value={student.id}>{student.user.name} · {student.studentId}</option>)}</select>
                <select value={enrollmentCourseId} onChange={(event) => { setEnrollmentPage(1); setEnrollmentCourseId(event.target.value); }} className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm"><option value="">All courses</option>{enrollmentCourses.map((course) => <option key={course.id} value={course.id}>{course.code} · {course.title}</option>)}</select>
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-4">Student</th><th className="px-5 py-4">Course</th><th className="px-5 py-4">Credits</th><th className="px-5 py-4">Enrolled</th><th className="px-5 py-4 text-right">Actions</th></tr></thead>
                    <tbody>
                      {enrollments.map((enrollment) => (
                        <tr key={enrollment.id} className="border-b border-slate-100 last:border-0">
                          <td className="px-5 py-4"><button onClick={() => { setEnrollmentStudentId(enrollment.student.id); setEnrollmentPage(1); }} className="text-left font-semibold hover:text-blue-600">{enrollment.student.user.name}</button><p className="mt-0.5 text-xs text-slate-400">{enrollment.student.studentId} · {enrollment.student.user.email}</p></td>
                          <td className="px-5 py-4"><button onClick={() => { setEnrollmentCourseId(enrollment.course.id); setEnrollmentPage(1); }} className="text-left font-semibold hover:text-blue-600">{enrollment.course.code} · {enrollment.course.title}</button></td>
                          <td className="px-5 py-4 text-slate-600">{enrollment.course.credits}</td>
                          <td className="px-5 py-4 text-slate-500">{new Date(enrollment.createdAt).toLocaleDateString("en-LK", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Colombo" })}</td>
                          <td className="px-5 py-4"><div className="flex justify-end"><button title="Remove enrollment" onClick={() => deleteEnrollment(enrollment)} className="grid h-8 w-8 place-items-center rounded-lg border border-red-100 text-red-500 hover:bg-red-50"><X size={15} /></button></div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!enrollments.length && <p className="py-12 text-center text-sm text-slate-400">No enrollments match your filters</p>}
                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4 text-sm"><span className="text-slate-500">Page {enrollmentPage} of {Math.max(1, Math.ceil(enrollmentTotal / 10))}</span><div className="flex gap-2"><button disabled={enrollmentPage === 1} onClick={() => setEnrollmentPage((page) => page - 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Previous</button><button disabled={enrollmentPage >= Math.ceil(enrollmentTotal / 10)} onClick={() => setEnrollmentPage((page) => page + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Next</button></div></div>
              </div>
            </>
          )}
        </div>
      </section>

      {modal && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"><div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-bold">{modal === "student" ? "Add student" : modal === "course" ? "Create course" : modal === "edit-student" ? "Edit student" : modal === "view-student" ? "Student details" : modal === "edit-course" ? "Edit course" : modal === "view-course" ? "Course details" : "Enroll student"}</h2><button onClick={() => setModal(null)}><X size={20} /></button></div>
        {modal === "student" && (
          <form onSubmit={createStudent} className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
              Full name
              <input name="name" required minLength={2} autoComplete="name" placeholder="Student's full name" className="h-11 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Email address
              <input name="email" required type="email" autoComplete="email" placeholder="student@example.edu" className="h-11 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Student ID
              <input name="studentId" required minLength={2} placeholder="STU-2026-002" className="h-11 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
              Initial password
              <input name="password" type="password" required minLength={12} maxLength={72} autoComplete="new-password" pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{12,72}" title="Use 12+ characters with uppercase, lowercase, a number, and a symbol." className="h-11 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 sm:col-span-2" />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
              Confirm password
              <input name="confirmPassword" type="password" required minLength={12} maxLength={72} autoComplete="new-password" className="h-11 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
            </label>
            <p className="text-xs text-slate-500 sm:col-span-2">Use at least 12 characters with uppercase, lowercase, a number, and a symbol. Give the student their initial password securely.</p>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Phone number <span className="font-normal text-slate-400">Optional</span>
              <input name="phone" type="tel" autoComplete="tel" placeholder="+94 77 000 0000" className="h-11 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Account status
              <select name="status" className="h-11 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10">
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="GRADUATED">Graduated</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
              Address <span className="font-normal text-slate-400">Optional</span>
              <textarea name="address" placeholder="Student's address" className="min-h-20 rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
            </label>
            {studentFormError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{studentFormError}</p>}
            <button disabled={creatingStudent} className="h-11 rounded-lg bg-blue-600 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2">
              {creatingStudent ? "Creating student..." : "Create student"}
            </button>
          </form>
        )}
        {modal === "course" && (
          <form onSubmit={createCourse} className="grid gap-4 sm:grid-cols-2">
            <input name="code" required placeholder="Course code" className="h-11 rounded-lg border border-slate-200 px-3 text-sm" />
            <input name="title" required placeholder="Course title" className="h-11 rounded-lg border border-slate-200 px-3 text-sm" />
            <input name="instructor" required placeholder="Lecturer / instructor" className="h-11 rounded-lg border border-slate-200 px-3 text-sm" />
            <select name="courseType" required defaultValue="CORE" className="h-11 rounded-lg border border-slate-200 px-3 text-sm"><option value="CORE">Core</option><option value="ELECTIVE">Elective</option><option value="PRACTICAL">Practical</option><option value="ONLINE">Online</option></select>
            <input name="credits" required type="number" min="1" max="12" defaultValue="3" placeholder="Credits" className="h-11 rounded-lg border border-slate-200 px-3 text-sm" />
            <input name="capacity" required type="number" min="1" max="500" defaultValue="30" placeholder="Capacity" className="h-11 rounded-lg border border-slate-200 px-3 text-sm" />
            <label className="grid gap-1 text-xs font-medium text-slate-500">Start date<input name="startDate" type="date" className="h-11 rounded-lg border border-slate-200 px-3 text-sm text-slate-900" /></label>
            <label className="grid gap-1 text-xs font-medium text-slate-500">End date<input name="endDate" type="date" className="h-11 rounded-lg border border-slate-200 px-3 text-sm text-slate-900" /></label>
            <textarea name="description" placeholder="Description" className="min-h-24 rounded-lg border border-slate-200 p-3 text-sm sm:col-span-2" />
            <button className="h-11 rounded-lg bg-blue-600 text-sm font-semibold text-white sm:col-span-2">Create course</button>
          </form>
        )}
        {modal === "edit-student" && selectedStudent && <form onSubmit={updateStudent} className="grid gap-4 sm:grid-cols-2"><input name="name" required defaultValue={selectedStudent.user.name} placeholder="Full name" className="h-11 rounded-lg border border-slate-200 px-3 text-sm sm:col-span-2" /><input name="email" required type="email" defaultValue={selectedStudent.user.email} placeholder="Email address" className="h-11 rounded-lg border border-slate-200 px-3 text-sm" /><input name="studentId" required defaultValue={selectedStudent.studentId} placeholder="Student ID" className="h-11 rounded-lg border border-slate-200 px-3 text-sm" /><input name="phone" defaultValue={selectedStudent.phone ?? ""} placeholder="Phone number" className="h-11 rounded-lg border border-slate-200 px-3 text-sm" /><select name="status" defaultValue={selectedStudent.status} className="h-11 rounded-lg border border-slate-200 px-3 text-sm"><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option><option value="GRADUATED">Graduated</option></select><textarea name="address" defaultValue={selectedStudent.address ?? ""} placeholder="Address" className="min-h-20 rounded-lg border border-slate-200 p-3 text-sm sm:col-span-2" /><button className="h-11 rounded-lg bg-blue-600 text-sm font-semibold text-white sm:col-span-2">Save changes</button></form>}
        {modal === "view-student" && selectedStudent && <div className="grid gap-4 text-sm sm:grid-cols-2"><div><p className="text-xs text-slate-400">Full name</p><p className="mt-1 font-semibold">{selectedStudent.user.name}</p></div><div><p className="text-xs text-slate-400">Student ID</p><p className="mt-1 font-semibold">{selectedStudent.studentId}</p></div><div><p className="text-xs text-slate-400">Email</p><p className="mt-1 break-all font-semibold">{selectedStudent.user.email}</p></div><div><p className="text-xs text-slate-400">Phone</p><p className="mt-1 font-semibold">{selectedStudent.phone || "Not provided"}</p></div><div className="sm:col-span-2"><p className="text-xs text-slate-400">Address</p><p className="mt-1 font-semibold">{selectedStudent.address || "Not provided"}</p></div><div><p className="text-xs text-slate-400">Account status</p><p className="mt-1 font-semibold">{selectedStudent.status}</p></div><div><p className="text-xs text-slate-400">Enrollment date</p><p className="mt-1 font-semibold">{new Date(selectedStudent.createdAt).toLocaleDateString("en-LK", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Colombo" })}</p></div><div className="sm:col-span-2"><p className="text-xs text-slate-400">Enrolled courses</p>{selectedStudent.enrollments.length ? <ul className="mt-2 space-y-1">{selectedStudent.enrollments.map((enrollment) => <li key={enrollment.id} className="font-medium">{enrollment.course.code} — {enrollment.course.title}</li>)}</ul> : <p className="mt-1 text-slate-500">No courses enrolled</p>}</div></div>}
        {modal === "edit-course" && selectedCourse && (
          <form onSubmit={updateCourse} className="grid gap-4 sm:grid-cols-2">
            <input name="code" required defaultValue={selectedCourse.code} placeholder="Course code" className="h-11 rounded-lg border border-slate-200 px-3 text-sm" />
            <input name="title" required defaultValue={selectedCourse.title} placeholder="Course title" className="h-11 rounded-lg border border-slate-200 px-3 text-sm" />
            <input name="instructor" required defaultValue={selectedCourse.instructor} placeholder="Lecturer / instructor" className="h-11 rounded-lg border border-slate-200 px-3 text-sm" />
            <select name="courseType" defaultValue={selectedCourse.courseType ?? "CORE"} className="h-11 rounded-lg border border-slate-200 px-3 text-sm"><option value="CORE">Core</option><option value="ELECTIVE">Elective</option><option value="PRACTICAL">Practical</option><option value="ONLINE">Online</option></select>
            <input name="credits" required type="number" min="1" max="12" defaultValue={selectedCourse.credits} className="h-11 rounded-lg border border-slate-200 px-3 text-sm" />
            <input name="capacity" required type="number" min="1" max="500" defaultValue={selectedCourse.capacity} className="h-11 rounded-lg border border-slate-200 px-3 text-sm" />
            <select name="status" defaultValue={selectedCourse.status} className="h-11 rounded-lg border border-slate-200 px-3 text-sm"><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select>
            <label className="grid gap-1 text-xs font-medium text-slate-500">Start date<input name="startDate" type="date" defaultValue={selectedCourse.startDate?.slice(0, 10) ?? ""} className="h-11 rounded-lg border border-slate-200 px-3 text-sm text-slate-900" /></label>
            <label className="grid gap-1 text-xs font-medium text-slate-500">End date<input name="endDate" type="date" defaultValue={selectedCourse.endDate?.slice(0, 10) ?? ""} className="h-11 rounded-lg border border-slate-200 px-3 text-sm text-slate-900" /></label>
            <textarea name="description" defaultValue={selectedCourse.description ?? ""} placeholder="Description" className="min-h-24 rounded-lg border border-slate-200 p-3 text-sm sm:col-span-2" />
            <button className="h-11 rounded-lg bg-blue-600 text-sm font-semibold text-white sm:col-span-2">Save changes</button>
          </form>
        )}
        {modal === "view-course" && selectedCourse && (
          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <div><p className="text-xs text-slate-400">Course code</p><p className="mt-1 font-semibold">{selectedCourse.code}</p></div>
            <div><p className="text-xs text-slate-400">Course type</p><p className="mt-1 font-semibold">{selectedCourse.courseType ?? "CORE"}</p></div>
            <div className="sm:col-span-2"><p className="text-xs text-slate-400">Course name</p><p className="mt-1 font-semibold">{selectedCourse.title}</p></div>
            <div><p className="text-xs text-slate-400">Lecturer</p><p className="mt-1 font-semibold">{selectedCourse.instructor}</p></div>
            <div><p className="text-xs text-slate-400">Credits</p><p className="mt-1 font-semibold">{selectedCourse.credits}</p></div>
            <div><p className="text-xs text-slate-400">Status</p><p className="mt-1 font-semibold">{selectedCourse.status}</p></div>
            <div><p className="text-xs text-slate-400">Enrolled / capacity</p><p className="mt-1 font-semibold">{selectedCourse._count?.enrollments ?? 0} / {selectedCourse.capacity}</p></div>
            <div><p className="text-xs text-slate-400">Start date</p><p className="mt-1 font-semibold">{formatCourseDate(selectedCourse.startDate)}</p></div>
            <div><p className="text-xs text-slate-400">End date</p><p className="mt-1 font-semibold">{formatCourseDate(selectedCourse.endDate)}</p></div>
            <div className="sm:col-span-2"><p className="text-xs text-slate-400">Description</p><p className="mt-1 whitespace-pre-wrap font-medium">{selectedCourse.description || "No description provided"}</p></div>
          </div>
        )}
        {modal === "enroll" && <form onSubmit={enroll} className="grid gap-4"><select name="studentId" required className="h-11 rounded-lg border border-slate-200 px-3 text-sm"><option value="">Select student</option>{enrollmentStudents.map((student) => <option key={student.id} value={student.id} disabled={student.status !== "ACTIVE"}>{student.user.name} — {student.studentId}{student.status !== "ACTIVE" ? ` (${student.status.toLowerCase()})` : ""}</option>)}</select><select name="courseId" required className="h-11 rounded-lg border border-slate-200 px-3 text-sm"><option value="">Select course</option>{enrollmentCourses.map((course) => <option key={course.id} value={course.id} disabled={course.status !== "ACTIVE"}>{course.code} — {course.title}{course.status !== "ACTIVE" ? " (inactive)" : ""}</option>)}</select><button className="h-11 rounded-lg bg-blue-600 text-sm font-semibold text-white">Enroll student</button></form>}
      </div></div>}
    </main>
  );
}
