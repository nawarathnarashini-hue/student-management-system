"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";

type AdminSession = {
  name: string;
  email: string;
  role: "ADMIN" | "STUDENT";
};

export default function AdminSettingsPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/me")
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!active) return;
        if (response.status === 401) {
          router.replace("/");
          return;
        }
        if (!response.ok) {
          setError(data?.error ?? "Unable to load account settings.");
          return;
        }
        if (data?.role !== "ADMIN") {
          router.replace("/student");
          return;
        }
        setAdmin(data);
      })
      .catch(() => {
        if (active) setError("Unable to connect to the server.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("newPassword") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");
    if (newPassword !== confirmPassword) {
      setError("The new password and confirmation do not match.");
      setSaving(false);
      return;
    }

    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: form.get("currentPassword"),
          newPassword,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error ?? "Unable to change password.");
        return;
      }
      setChanged(true);
    } catch {
      setError("Unable to connect to the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f7fb] px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <a href="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900">
          <ArrowLeft size={17} /> Back to dashboard
        </a>
        <header className="mt-7">
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">Administrator</p>
          <h1 className="mt-2 text-3xl font-bold">Account settings</h1>
          <p className="mt-2 text-sm text-slate-500">Manage your account access and password.</p>
        </header>

        {error && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-start gap-4">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
              <ShieldCheck size={21} />
            </div>
            <div>
              <h2 className="font-bold">Administrator account</h2>
              {loading ? (
                <p className="mt-2 text-sm text-slate-500">Loading account details…</p>
              ) : admin ? (
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs text-slate-400">Name</dt><dd className="mt-1 font-medium">{admin.name}</dd></div>
                  <div><dt className="text-xs text-slate-400">Email</dt><dd className="mt-1 break-all font-medium">{admin.email}</dd></div>
                </dl>
              ) : null}
            </div>
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-start gap-4">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
              <KeyRound size={21} />
            </div>
            <div className="w-full">
              <h2 className="font-bold">Change password</h2>
              <p className="mt-1 text-sm text-slate-500">Changing your password signs out all active refresh sessions.</p>
              {changed ? (
                <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-sm font-medium text-emerald-800">Password updated. Sign in again to continue.</p>
                  <button onClick={() => router.replace("/")} className="mt-3 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800">
                    Continue to sign in
                  </button>
                </div>
              ) : (
                <form onSubmit={changePassword} className="mt-5 grid gap-4">
                  <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                    Current password
                    <input name="currentPassword" type="password" autoComplete="current-password" required maxLength={72} className="h-11 rounded-lg border border-slate-200 px-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                    New password
                    <input name="newPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={72} className="h-11 rounded-lg border border-slate-200 px-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
                    <span className="text-xs font-normal text-slate-500">Use at least 12 characters with uppercase, lowercase, a number, and a symbol.</span>
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                    Confirm new password
                    <input name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={72} className="h-11 rounded-lg border border-slate-200 px-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
                  </label>
                  <button disabled={saving || loading || !admin} className="mt-1 h-11 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">
                    {saving ? "Updating password…" : "Update password"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
