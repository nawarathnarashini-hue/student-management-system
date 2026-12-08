"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  Mail,
} from "lucide-react";

export default function Home() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me").then(async (res) => {
      if (!res.ok || !active) return;
      const text = await res.text();
      if (!text) return;
      let user: { role?: string };
      try {
        user = JSON.parse(text);
      } catch {
        return;
      }
      if (!active) return;
      if (user.role === "ADMIN") router.replace("/admin");
      if (user.role === "STUDENT") router.replace("/student");
    }).catch(() => {
      if (active) {
        setError("Could not check your existing sign-in. You can still sign in below.");
      }
    });
    return () => {
      active = false;
    };
  }, [router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      const text = await response.text();
      let data: {
        error?: string;
        user?: { role?: "ADMIN" | "STUDENT" };
      };
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        setError("The server returned an unexpected response. Please try again.");
        return;
      }
      if (!response.ok) {
        setError(data.error ?? "Unable to sign in. Check your details and try again.");
        return;
      }
      if (data.user?.role === "ADMIN") {
        router.replace("/admin");
      } else if (data.user?.role === "STUDENT") {
        router.replace("/student");
      } else {
        setError("Unable to determine your account role. Please contact an administrator.");
      }
    } catch {
      setError("Unable to connect to the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f7fb] lg:grid lg:grid-cols-[43%_57%]">
      <section className="relative hidden overflow-hidden bg-[#071a3d] px-12 py-10 text-white lg:flex lg:flex-col">
        <div className="absolute -left-24 bottom-16 h-72 w-72 rounded-full border border-white/5" />
        <div className="absolute -left-8 bottom-32 h-72 w-72 rounded-full border border-white/5" />
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-blue-500">
            <GraduationCap size={24} />
          </div>
          <div>
            <p className="font-bold tracking-wide">EduCore</p>
            <p className="text-xs text-blue-200">FutureGen Education</p>
          </div>
        </div>
        <div className="my-auto max-w-md pb-8">
          <p className="mb-5 text-sm font-semibold uppercase tracking-[0.25em] text-blue-300">Student Management</p>
          <h1 className="text-5xl font-semibold leading-[1.08]">Everything your campus needs.</h1>
          <p className="mt-6 max-w-sm text-base leading-7 text-blue-100/75">
            A clear, secure workspace for managing students, courses and academic progress.
          </p>
          <div className="mt-10 space-y-4 text-sm text-blue-50">
            {["Centralized student records", "Effortless course administration", "Real-time enrollment insights"].map((item) => (
              <div className="flex items-center gap-3" key={item}>
                <CheckCircle2 size={18} className="text-blue-400" />
                {item}
              </div>
            ))}
          </div>
        </div>
        <img src="/campus.svg" alt="EduCore campus" className="absolute bottom-16 right-[-90px] w-[430px] opacity-30" />
        <p className="text-xs text-blue-300/60">© 2026 YMBA FutureGen</p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="w-full max-w-[420px]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#071a3d] text-white">
              <GraduationCap size={22} />
            </div>
            <span className="font-bold text-slate-900">EduCore</span>
          </div>
          <p className="mb-2 text-sm font-semibold text-blue-600">Welcome back</p>
          <h2 className="text-3xl font-bold text-slate-950">Sign in to your account</h2>
          <p className="mt-2 text-sm text-slate-500">Enter your details to access the platform.</p>

          <form onSubmit={submit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-700">Email address</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  id="email"
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@school.edu"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={loading}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-semibold text-slate-700">Password</label>
              <div className="relative">
                <LockKeyhole className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  id="password"
                  required
                  minLength={6}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  disabled={loading}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-12 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            {error && <div role="alert" aria-live="polite" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>}
            <button
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1768d4] text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign in"}
              {!loading && <ArrowRight size={17} />}
            </button>
          </form>
          <p className="mt-8 text-center text-xs text-slate-400">Protected access · Authorized personnel only</p>
        </div>
      </section>
    </main>
  );
}

