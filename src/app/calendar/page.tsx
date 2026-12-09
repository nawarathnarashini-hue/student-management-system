"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, ArrowRight, CalendarDays, Clock3, MapPin, Pencil, Plus, Trash2, X,
} from "lucide-react";

const TIME_ZONE = "Asia/Colombo";
const CATEGORIES = ["CLASS", "EXAM", "ASSIGNMENT", "MEETING", "HOLIDAY", "OTHER"] as const;
type CalendarCategory = (typeof CATEGORIES)[number];
type CalendarView = "month" | "week" | "day";
type CalendarUser = { role: "ADMIN" | "STUDENT"; name: string };
type CalendarCourse = { id: string; code: string; title: string };
type CalendarEvent = {
  id: string;
  title: string;
  description: string | null;
  category: CalendarCategory;
  location: string | null;
  startAt: string;
  endAt: string;
  course: CalendarCourse | null;
};

const CATEGORY_LABELS: Record<CalendarCategory, string> = {
  CLASS: "Class",
  EXAM: "Exam",
  ASSIGNMENT: "Assignment",
  MEETING: "Meeting",
  HOLIDAY: "Holiday",
  OTHER: "Other academic event",
};

const CATEGORY_STYLES: Record<CalendarCategory, string> = {
  CLASS: "border-blue-200 bg-blue-50 text-blue-800",
  EXAM: "border-red-200 bg-red-50 text-red-800",
  ASSIGNMENT: "border-amber-200 bg-amber-50 text-amber-800",
  MEETING: "border-violet-200 bg-violet-50 text-violet-800",
  HOLIDAY: "border-emerald-200 bg-emerald-50 text-emerald-800",
  OTHER: "border-slate-200 bg-slate-50 text-slate-700",
};

const DATE_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function dateKeyInColombo(value: Date) {
  const parts = DATE_FORMAT.formatToParts(value);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function dateFromKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function addDays(key: string, count: number) {
  const date = dateFromKey(key);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

function startOfWeek(key: string) {
  const day = dateFromKey(key).getUTCDay();
  return addDays(key, -((day + 6) % 7));
}

function monthDays(key: string) {
  const date = dateFromKey(key);
  const first = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`;
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

function colomboMidnight(key: string) {
  return new Date(`${key}T00:00:00+05:30`).toISOString();
}

function eventOccursOn(event: CalendarEvent, key: string) {
  const dayStart = new Date(colomboMidnight(key)).getTime();
  const nextDay = new Date(colomboMidnight(addDays(key, 1))).getTime();
  return new Date(event.startAt).getTime() < nextDay && new Date(event.endAt).getTime() > dayStart;
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-LK", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: TIME_ZONE,
  }).format(new Date(value));
}

function formatLongDate(key: string) {
  return new Intl.DateTimeFormat("en-LK", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TIME_ZONE,
  }).format(dateFromKey(key));
}

function formatEventDate(value: string) {
  return new Intl.DateTimeFormat("en-LK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: TIME_ZONE,
  }).format(new Date(value));
}

function toColomboInput(value: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

function fromColomboInput(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value) return null;
  return new Date(`${value}:00+05:30`).toISOString();
}

function eventRange(selectedDate: string, view: CalendarView) {
  const first = view === "month"
    ? startOfWeek(`${selectedDate.slice(0, 7)}-01`)
    : view === "week"
      ? startOfWeek(selectedDate)
      : selectedDate;
  const days = view === "month" ? 42 : view === "week" ? 7 : 1;
  return { first, afterLast: addDays(first, days) };
}

export default function CalendarPage() {
  const router = useRouter();
  const [user, setUser] = useState<CalendarUser | null>(null);
  const [selectedDate, setSelectedDate] = useState("2026-01-01");
  const [todayKey, setTodayKey] = useState("2026-01-01");
  const [now, setNow] = useState("");
  const [view, setView] = useState<CalendarView>("month");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<CalendarEvent[]>([]);
  const [courses, setCourses] = useState<CalendarCourse[]>([]);
  const [loadingUser, setLoadingUser] = useState(true);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [eventError, setEventError] = useState("");

  const range = useMemo(() => eventRange(selectedDate, view), [selectedDate, view]);

  const loadUser = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/me");
      if (!response.ok) {
        router.replace("/");
        return;
      }
      const account = await response.json();
      if (account.role !== "ADMIN" && account.role !== "STUDENT") {
        router.replace("/");
        return;
      }
      const currentTime = new Date();
      const currentDate = dateKeyInColombo(currentTime);
      setSelectedDate(currentDate);
      setTodayKey(currentDate);
      setNow(currentTime.toISOString());
      setUser({ role: account.role, name: account.name });
    } catch {
      setError("Unable to verify your session. Check your connection and try again.");
    } finally {
      setLoadingUser(false);
    }
  }, [router]);

  useEffect(() => {
    const timer = setTimeout(() => void loadUser(), 0);
    return () => clearTimeout(timer);
  }, [loadUser]);

  const loadEvents = useCallback(async () => {
    setLoadingEvents(true);
    setError("");
    const today = dateKeyInColombo(new Date());
    const [calendarResponse, upcomingResponse] = await Promise.all([
      fetch(`/api/calendar-events?from=${encodeURIComponent(colomboMidnight(range.first))}&to=${encodeURIComponent(colomboMidnight(range.afterLast))}`),
      fetch(`/api/calendar-events?from=${encodeURIComponent(colomboMidnight(today))}&to=${encodeURIComponent(colomboMidnight(addDays(today, 31)))}`),
    ]).catch(() => {
      setError("Unable to connect to the calendar. Please try again.");
      return [null, null] as const;
    });
    try {
      if (!calendarResponse || !upcomingResponse) return;
      if (calendarResponse.status === 401 || upcomingResponse.status === 401) {
        router.replace("/");
        return;
      }
      const [calendarData, upcomingData] = await Promise.all([
        calendarResponse.json().catch(() => null),
        upcomingResponse.json().catch(() => null),
      ]);
      if (!calendarResponse.ok || !upcomingResponse.ok) {
        setError(calendarData?.error ?? upcomingData?.error ?? "Unable to load calendar events.");
        return;
      }
      setEvents(calendarData);
      setUpcomingEvents(upcomingData);
    } catch {
      setError("Unable to load calendar events. Please try again.");
    } finally {
      setLoadingEvents(false);
    }
  }, [range.afterLast, range.first, router]);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => void loadEvents(), 0);
    return () => clearTimeout(timer);
  }, [loadEvents, user]);

  const loadCourses = useCallback(async () => {
    try {
      const response = await fetch("/api/courses?status=ALL&page=1&pageSize=50");
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error ?? "Unable to load courses for calendar events.");
        return;
      }
      setCourses(data.items);
    } catch {
      setError("Unable to load courses for calendar events.");
    }
  }, []);

  useEffect(() => {
    if (user?.role !== "ADMIN") return;
    const timer = setTimeout(() => void loadCourses(), 0);
    return () => clearTimeout(timer);
  }, [loadCourses, user?.role]);

  function navigateMonth(direction: number) {
    const date = dateFromKey(selectedDate);
    const next = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + direction, 1, 12));
    setSelectedDate(next.toISOString().slice(0, 10));
  }

  function navigatePeriod(direction: number) {
    if (view === "month") {
      navigateMonth(direction);
      return;
    }
    setSelectedDate(addDays(selectedDate, direction * (view === "week" ? 7 : 1)));
  }

  function openCreate(dateKey = selectedDate) {
    setSelectedDate(dateKey);
    setSelectedEvent(null);
    setEditingEvent(null);
    setEventError("");
    setEventDialogOpen(true);
  }

  async function saveEvent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const startAt = fromColomboInput(form.get("startAt"));
    const endAt = fromColomboInput(form.get("endAt"));
    if (!startAt || !endAt || new Date(endAt) <= new Date(startAt)) {
      setEventError("End time must be after start time.");
      return;
    }
    setSaving(true);
    setEventError("");
    const payload = {
      title: form.get("title"),
      category: form.get("category"),
      description: form.get("description") || null,
      location: form.get("location") || null,
      courseId: form.get("courseId") || null,
      startAt,
      endAt,
    };
    try {
      const response = await fetch(editingEvent ? `/api/calendar-events/${editingEvent.id}` : "/api/calendar-events", {
        method: editingEvent ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setEventError(data?.error ?? "Unable to save this event.");
        return;
      }
      setEventDialogOpen(false);
      setEditingEvent(null);
      setMessage(editingEvent ? "Calendar event updated." : "Calendar event created.");
      void loadEvents();
    } catch {
      setEventError("Unable to connect to the server. The event was not saved.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent(event: CalendarEvent) {
    if (!confirm(`Delete "${event.title}"? This action cannot be undone.`)) return;
    try {
      const response = await fetch(`/api/calendar-events/${event.id}`, { method: "DELETE" });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error ?? "Unable to delete this event.");
        return;
      }
      setSelectedEvent(null);
      setMessage("Calendar event deleted.");
      void loadEvents();
    } catch {
      setError("Unable to connect to the server. The event was not deleted.");
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
  }

  if (loadingUser) {
    return <main className="grid min-h-screen place-items-center bg-[#f4f7fb] text-sm text-slate-500">Loading calendar...</main>;
  }
  if (!user) {
    return <main className="grid min-h-screen place-items-center bg-[#f4f7fb] p-5"><div className="rounded-2xl border border-slate-200 bg-white p-8 text-center"><p className="font-semibold text-slate-800">{error || "Please sign in to view the calendar."}</p><button onClick={() => router.replace("/")} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Go to sign in</button></div></main>;
  }

  const visibleDays = view === "month"
    ? monthDays(selectedDate)
    : view === "week"
      ? Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(selectedDate), index))
      : [selectedDate];
  const monthTitle = new Intl.DateTimeFormat("en-LK", {
    month: "long",
    year: "numeric",
    timeZone: TIME_ZONE,
  }).format(dateFromKey(selectedDate));
  const periodTitle = view === "month"
    ? monthTitle
    : view === "day"
      ? formatLongDate(selectedDate)
      : `${formatLongDate(visibleDays[0])} – ${formatLongDate(visibleDays[6])}`;
  const upcoming = now
    ? upcomingEvents.filter((event) => new Date(event.endAt) >= new Date(now)).slice(0, 6)
    : [];

  return (
    <main className="min-h-screen bg-[#f4f7fb] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-[72px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <a href={user.role === "ADMIN" ? "/admin" : "/student"} aria-label="Back to dashboard" className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"><ArrowLeft size={17} /></a>
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#071a3d] text-white"><CalendarDays size={20} /></div>
            <div><p className="font-bold">Academic calendar</p><p className="text-xs text-slate-400">{user.role === "ADMIN" ? "Administrator" : "Student"} · Sri Lanka time</p></div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm font-medium text-slate-500 sm:block">{user.name}</span>
            {user.role === "ADMIN" && <button onClick={() => openCreate()} className="flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-3 text-sm font-semibold text-white hover:bg-blue-700 sm:px-4"><Plus size={17} /><span className="hidden sm:inline">Add event</span><span className="sm:hidden">Add</span></button>}
            <button onClick={logout} className="h-10 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"><span className="hidden sm:inline">Sign out</span><span className="sm:hidden">Exit</span></button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:py-8">
        {message && <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"><span>{message}</span><button aria-label="Dismiss notification" onClick={() => setMessage("")}><X size={16} /></button></div>}
        {error && <div role="alert" className="mb-4 flex items-center justify-between rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError("")}><X size={16} /></button></div>}

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-3">
                <h1 className="min-w-0 text-lg font-bold sm:text-xl">{periodTitle}</h1>
                <div className="flex shrink-0 gap-1">
                  <button aria-label="Previous period" onClick={() => navigatePeriod(-1)} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"><ArrowLeft size={16} /></button>
                  <button aria-label="Next period" onClick={() => navigatePeriod(1)} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"><ArrowRight size={16} /></button>
                  <button onClick={() => setSelectedDate(todayKey)} className="h-9 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-600 hover:bg-slate-50">Today</button>
                </div>
              </div>
              <div className="flex w-full rounded-lg border border-slate-200 p-1 sm:w-auto">
                {(["month", "week", "day"] as const).map((option) => (
                  <button key={option} onClick={() => setView(option)} className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium capitalize sm:flex-none ${view === option ? "bg-blue-600 text-white" : "text-slate-500 hover:bg-slate-50"}`}>{option}</button>
                ))}
              </div>
            </div>

            {loadingEvents && <div className="mb-3 text-xs text-slate-400">Updating events...</div>}
            {view === "month" ? (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <div key={day} className="py-2.5">{day}</div>)}
                </div>
                <div className="grid grid-cols-7">
                  {visibleDays.map((day) => {
                    const dayEvents = events.filter((event) => eventOccursOn(event, day));
                    const isCurrentMonth = day.slice(0, 7) === selectedDate.slice(0, 7);
                    return (
                      <div key={day} className={`min-h-[112px] border-b border-r border-slate-100 p-1.5 sm:min-h-[132px] sm:p-2 ${isCurrentMonth ? "bg-white" : "bg-slate-50/70"}`}>
                        <div className="mb-1 flex items-center justify-between">
                          <button onClick={() => setSelectedDate(day)} aria-label={`View ${formatLongDate(day)}`} className={`grid h-7 w-7 place-items-center rounded-full text-xs font-semibold ${day === todayKey ? "bg-blue-600 text-white" : isCurrentMonth ? "text-slate-700 hover:bg-slate-100" : "text-slate-400"}`}>{Number(day.slice(-2))}</button>
                          {user.role === "ADMIN" && <button aria-label={`Add event on ${formatLongDate(day)}`} onClick={() => openCreate(day)} className="grid h-6 w-6 place-items-center rounded text-slate-400 hover:bg-blue-50 hover:text-blue-600"><Plus size={14} /></button>}
                        </div>
                        <div className="space-y-1">
                          {dayEvents.slice(0, 3).map((event) => (
                            <button key={event.id} onClick={() => setSelectedEvent(event)} title={`${formatTime(event.startAt)} · ${event.title}`} className={`block w-full truncate rounded border px-1.5 py-1 text-left text-[10px] font-medium sm:text-xs ${CATEGORY_STYLES[event.category]}`}>
                              <span className="hidden sm:inline">{formatTime(event.startAt)} </span>{event.title}
                            </button>
                          ))}
                          {dayEvents.length > 3 && <button onClick={() => { setSelectedDate(day); setView("day"); }} className="px-1 text-[10px] font-semibold text-blue-600">+{dayEvents.length - 3} more</button>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className={view === "week" ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7" : "space-y-3"}>
                {visibleDays.map((day) => {
                  const dayEvents = events.filter((event) => eventOccursOn(event, day));
                  return (
                    <section key={day} className={`min-h-36 rounded-xl border border-slate-200 ${view === "day" ? "bg-white" : "bg-white"}`}>
                      <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2.5">
                        <button onClick={() => { setSelectedDate(day); setView("day"); }} className={`text-sm font-semibold ${day === todayKey ? "text-blue-700" : "text-slate-800"}`}>{new Intl.DateTimeFormat("en-LK", { weekday: view === "week" ? "short" : "long", day: "numeric", month: "short", timeZone: TIME_ZONE }).format(dateFromKey(day))}</button>
                        {user.role === "ADMIN" && <button aria-label={`Add event on ${formatLongDate(day)}`} onClick={() => openCreate(day)} className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-blue-50 hover:text-blue-600"><Plus size={15} /></button>}
                      </div>
                      <div className="space-y-2 p-2">
                        {dayEvents.map((event) => (
                          <button key={event.id} onClick={() => setSelectedEvent(event)} className={`w-full rounded-lg border p-2.5 text-left ${CATEGORY_STYLES[event.category]}`}>
                            <p className="text-[11px] font-semibold">{formatTime(event.startAt)} – {formatTime(event.endAt)}</p>
                            <p className="mt-1 text-sm font-bold">{event.title}</p>
                            <p className="mt-1 text-xs">{event.course ? `${event.course.code} · ${event.course.title}` : CATEGORY_LABELS[event.category]}</p>
                            {event.location && <p className="mt-1 truncate text-xs">{event.location}</p>}
                          </button>
                        ))}
                        {!dayEvents.length && <p className="py-5 text-center text-xs text-slate-400">No events</p>}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2"><CalendarDays size={18} className="text-blue-600" /><div><h2 className="font-bold">Upcoming events</h2><p className="text-xs text-slate-400">Next 30 days · Colombo time</p></div></div>
            <div className="space-y-3">
              {upcoming.map((event) => (
                <button key={event.id} onClick={() => setSelectedEvent(event)} className="w-full rounded-xl border border-slate-100 p-3 text-left hover:border-blue-200 hover:bg-blue-50/40">
                  <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${CATEGORY_STYLES[event.category]}`}>{CATEGORY_LABELS[event.category]}</span>
                  <p className="mt-2 text-sm font-semibold text-slate-800">{event.title}</p>
                  <p className="mt-1 text-xs text-slate-500">{formatEventDate(event.startAt)} · {formatTime(event.startAt)}</p>
                  {event.course && <p className="mt-1 truncate text-xs text-slate-400">{event.course.code} · {event.course.title}</p>}
                </button>
              ))}
              {!upcoming.length && <p className="rounded-xl bg-slate-50 px-3 py-8 text-center text-sm text-slate-400">No upcoming events.</p>}
            </div>
          </aside>
        </div>
      </div>

      {selectedEvent && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedEvent(null); }}>
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-start justify-between gap-3"><div><span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${CATEGORY_STYLES[selectedEvent.category]}`}>{CATEGORY_LABELS[selectedEvent.category]}</span><h2 className="mt-3 text-xl font-bold">{selectedEvent.title}</h2></div><button aria-label="Close event details" onClick={() => setSelectedEvent(null)} className="text-slate-400 hover:text-slate-700"><X size={20} /></button></div>
            <div className="space-y-4 text-sm">
              <div className="flex gap-3 text-slate-600"><CalendarDays size={17} className="shrink-0 text-slate-400" /><p>{formatEventDate(selectedEvent.startAt)}</p></div>
              <div className="flex gap-3 text-slate-600"><Clock3 size={17} className="shrink-0 text-slate-400" /><p>{formatTime(selectedEvent.startAt)} – {formatTime(selectedEvent.endAt)} (Asia/Colombo)</p></div>
              {selectedEvent.location && <div className="flex gap-3 text-slate-600"><MapPin size={17} className="shrink-0 text-slate-400" /><p>{selectedEvent.location}</p></div>}
              {selectedEvent.course && <div><p className="text-xs text-slate-400">Course</p><p className="mt-1 font-semibold">{selectedEvent.course.code} · {selectedEvent.course.title}</p></div>}
              {selectedEvent.description && <div><p className="text-xs text-slate-400">Description</p><p className="mt-1 whitespace-pre-wrap text-slate-700">{selectedEvent.description}</p></div>}
            </div>
            {user.role === "ADMIN" && <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4"><button onClick={() => { setEditingEvent(selectedEvent); setSelectedEvent(null); setEventError(""); setEventDialogOpen(true); }} className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700"><Pencil size={15} />Edit</button><button onClick={() => void deleteEvent(selectedEvent)} className="flex h-10 items-center gap-2 rounded-lg bg-red-50 px-4 text-sm font-semibold text-red-700"><Trash2 size={15} />Delete</button></div>}
          </div>
        </div>
      )}

      {eventDialogOpen && user.role === "ADMIN" && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setEventDialogOpen(false); }}>
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-bold">{editingEvent ? "Edit academic event" : "Add academic event"}</h2><button aria-label="Close event form" onClick={() => setEventDialogOpen(false)} className="text-slate-400 hover:text-slate-700"><X size={20} /></button></div>
            {eventError && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{eventError}</p>}
            <form key={editingEvent?.id ?? selectedDate} onSubmit={saveEvent} className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-medium text-slate-500 sm:col-span-2">Event title<input name="title" required minLength={2} maxLength={120} defaultValue={editingEvent?.title ?? ""} placeholder="e.g. Mathematics midterm" className="h-11 rounded-lg border border-slate-200 px-3 text-sm text-slate-900" /></label>
              <label className="grid gap-1 text-xs font-medium text-slate-500">Category<select name="category" defaultValue={editingEvent?.category ?? "CLASS"} className="h-11 rounded-lg border border-slate-200 px-3 text-sm text-slate-900">{CATEGORIES.map((category) => <option key={category} value={category}>{CATEGORY_LABELS[category]}</option>)}</select></label>
              <label className="grid gap-1 text-xs font-medium text-slate-500">Course (optional)<select name="courseId" defaultValue={editingEvent?.course?.id ?? ""} className="h-11 rounded-lg border border-slate-200 px-3 text-sm text-slate-900"><option value="">General event</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.code} · {course.title}</option>)}</select></label>
              <label className="grid gap-1 text-xs font-medium text-slate-500">Start date &amp; time<input name="startAt" type="datetime-local" required defaultValue={editingEvent ? toColomboInput(editingEvent.startAt) : `${selectedDate}T09:00`} className="h-11 rounded-lg border border-slate-200 px-3 text-sm text-slate-900" /></label>
              <label className="grid gap-1 text-xs font-medium text-slate-500">End date &amp; time<input name="endAt" type="datetime-local" required defaultValue={editingEvent ? toColomboInput(editingEvent.endAt) : `${selectedDate}T10:00`} className="h-11 rounded-lg border border-slate-200 px-3 text-sm text-slate-900" /></label>
              <label className="grid gap-1 text-xs font-medium text-slate-500 sm:col-span-2">Location<input name="location" maxLength={160} defaultValue={editingEvent?.location ?? ""} placeholder="Room or venue" className="h-11 rounded-lg border border-slate-200 px-3 text-sm text-slate-900" /></label>
              <label className="grid gap-1 text-xs font-medium text-slate-500 sm:col-span-2">Description<textarea name="description" defaultValue={editingEvent?.description ?? ""} placeholder="Additional details" className="min-h-24 rounded-lg border border-slate-200 p-3 text-sm text-slate-900" /></label>
              <button disabled={saving} className="h-11 rounded-lg bg-blue-600 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2">{saving ? "Saving..." : editingEvent ? "Save changes" : "Create event"}</button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
