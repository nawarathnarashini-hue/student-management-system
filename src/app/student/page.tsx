"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, GraduationCap, LogOut, Mail, MapPin, Phone, User } from "lucide-react";

type StudentProfile = {
  studentId: string;
  phone?: string;
  address?: string;
  status: string;
  user: { name: string; email: string };
  enrollments: { id: string; course: { code: string; title: string; instructor: string; credits: number } }[];
};

export default function StudentPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");

  function courseImage(code: string, title: string) {
    if (/CS|COMPUT|SOFTWARE/i.test(`${code} ${title}`)) return "/course-cs.svg";
    if (/BUSINESS|MANAGEMENT|MARKETING/i.test(`${code} ${title}`)) return "/course-business.svg";
    return "/course-language.svg";
  }

  async function load() {
    const res = await fetch("/api/students/me");
    if (res.status === 401 || res.status === 403) { router.replace("/"); return; }
    if (res.ok) setProfile(await res.json());
  }

  useEffect(() => { load(); }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const res = await fetch("/api/students/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: form.get("name"), phone: form.get("phone"), address: form.get("address") }),
    });
    if (res.ok) {
      setEditing(false);
      setMessage("Profile updated successfully");
      load();
    }
  }

  if (!profile) return <main className="grid min-h-screen place-items-center bg-[#f4f7fb] text-sm text-slate-500">Loading your workspace...</main>;

  return (
    <main className="min-h-screen bg-[#f4f7fb]">
      <header className="h-[72px] border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-5">
          <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-[#071a3d] text-white"><GraduationCap size={21} /></div><div><p className="font-bold text-slate-900">EduCore</p><p className="text-xs text-slate-400">Student portal</p></div></div>
          <button onClick={logout} className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"><LogOut size={16} /><span className="hidden sm:inline">Sign out</span></button>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-5 py-8">
        {message && <div className="mb-5 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>}
        <div className="mb-7"><p className="text-sm text-slate-500">Student dashboard</p><h1 className="mt-1 text-2xl font-bold text-slate-950">Welcome, {profile.user.name}</h1></div>
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6">
            <div className="mb-5 flex items-center gap-4"><div className="grid h-14 w-14 place-items-center rounded-full bg-blue-100 text-xl font-bold text-blue-700">{profile.user.name[0]}</div><div><p className="font-bold">{profile.user.name}</p><p className="mt-1 text-xs font-semibold text-emerald-600">{profile.status}</p></div></div>
            {!editing ? <>
              <div className="space-y-4 border-t border-slate-100 pt-5 text-sm"><div className="flex gap-3 text-slate-600"><User size={17} className="text-slate-400" /><div><p className="text-xs text-slate-400">Student ID</p><p className="mt-0.5 font-medium text-slate-800">{profile.studentId}</p></div></div><div className="flex gap-3 text-slate-600"><Mail size={17} className="text-slate-400" /><div><p className="text-xs text-slate-400">Email</p><p className="mt-0.5 break-all font-medium text-slate-800">{profile.user.email}</p></div></div><div className="flex gap-3 text-slate-600"><Phone size={17} className="text-slate-400" /><div><p className="text-xs text-slate-400">Phone</p><p className="mt-0.5 font-medium text-slate-800">{profile.phone || "Not provided"}</p></div></div><div className="flex gap-3 text-slate-600"><MapPin size={17} className="text-slate-400" /><div><p className="text-xs text-slate-400">Address</p><p className="mt-0.5 font-medium text-slate-800">{profile.address || "Not provided"}</p></div></div></div>
              <button onClick={() => setEditing(true)} className="mt-6 h-10 w-full rounded-lg border border-slate-200 text-sm font-semibold hover:border-blue-300">Edit profile</button>
            </> : <form onSubmit={save} className="space-y-3 border-t border-slate-100 pt-5"><input name="name" defaultValue={profile.user.name} required className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" /><input name="phone" defaultValue={profile.phone ?? ""} placeholder="Phone number" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" /><textarea name="address" defaultValue={profile.address ?? ""} placeholder="Address" className="min-h-20 w-full rounded-lg border border-slate-200 p-3 text-sm" /><div className="flex gap-2"><button type="button" onClick={() => setEditing(false)} className="h-10 flex-1 rounded-lg border border-slate-200 text-sm font-semibold">Cancel</button><button className="h-10 flex-1 rounded-lg bg-blue-600 text-sm font-semibold text-white">Save</button></div></form>}
          </aside>
          <section>
            <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">My courses</h2><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">{profile.enrollments.length} enrolled</span></div>
            <div className="grid gap-4 md:grid-cols-2">{profile.enrollments.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><img src={courseImage(item.course.code, item.course.title)} alt="" className="h-36 w-full object-cover" /><div className="p-5"><div className="flex items-center justify-between"><p className="text-xs font-bold text-blue-600">{item.course.code}</p><div className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-600"><BookOpen size={17} /></div></div><h3 className="mt-2 font-bold text-slate-900">{item.course.title}</h3><p className="mt-2 text-sm text-slate-500">{item.course.instructor}</p><div className="mt-5 border-t border-slate-100 pt-4 text-xs font-semibold text-slate-500">{item.course.credits} CREDITS</div></div></article>)}</div>
            {!profile.enrollments.length && <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center"><BookOpen className="mx-auto text-slate-300" size={32} /><p className="mt-3 text-sm text-slate-500">You are not enrolled in any courses yet.</p></div>}
          </section>
        </div>
      </div>
    </main>
  );
}
