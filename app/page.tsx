"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Capacity = { min: number; max: number };
type Room = { id: string; name: string; capacity: Capacity };
type Booking = {
  id: number;
  roomId: string;
  bookedBy: string;
  purpose: string | null;
  startAt: string;
  endAt: string;
};

const DAY_START_HOUR = 8;
const DAY_END_HOUR = 20;
const HOUR_HEIGHT = 56;
const PX_PER_MIN = HOUR_HEIGHT / 60;
const SNAP_MIN = 30;

const HOURS = Array.from(
  { length: DAY_END_HOUR - DAY_START_HOUR + 1 },
  (_, i) => DAY_START_HOUR + i,
);

function pad(n: number): string {
  return String(n).padStart(2, "0");
}
function toLocalInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}
function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}
function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
function formatLongDate(d: Date): string {
  return new Intl.DateTimeFormat("es-CL", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(d);
}
function formatTime(d: Date): string {
  return new Intl.DateTimeFormat("es-CL", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}
function formatCapacity(c: Capacity): string {
  return c.min === c.max ? `${c.min}` : `${c.min}-${c.max}`;
}

const inputClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50";

const labelClass = "text-xs font-medium text-slate-550";

const cardClass =
  "rounded-lg border border-border bg-card text-card-foreground shadow-sm";

const cardTitleClass =
  "text-lg font-bold leading-none tracking-tight text-slate-700";

const btnPrimary =
  "inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-50";

const btnOutline =
  "inline-flex h-8 items-center justify-center whitespace-nowrap rounded-md border border-input bg-background px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20";

const btnIcon =
  "inline-flex h-8 w-8 items-center justify-center whitespace-nowrap rounded-md border border-input bg-background text-slate-600 transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20";

export default function Home() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(() =>
    startOfDay(new Date()),
  );

  const [roomId, setRoomId] = useState<string>("");
  const [bookedBy, setBookedBy] = useState("");
  const [purpose, setPurpose] = useState("");
  const [startAt, setStartAt] = useState(() => {
    const d = new Date();
    d.setMinutes(0, 0, 0);
    d.setHours(d.getHours() + 1);
    return toLocalInput(d);
  });
  const [endAt, setEndAt] = useState(() => {
    const d = new Date();
    d.setMinutes(0, 0, 0);
    d.setHours(d.getHours() + 2);
    return toLocalInput(d);
  });
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement | null>(null);

  async function load() {
    setLoading(true);
    try {
      const from = addDays(startOfDay(new Date()), -1).toISOString();
      const to = addDays(startOfDay(new Date()), 30).toISOString();
      const [r, b] = await Promise.all([
        fetch("/api/rooms").then((res) => res.json()),
        fetch(
          `/api/bookings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        ).then((res) => res.json()),
      ]);
      setRooms(r.rooms);
      setBookings(b.bookings);
      if (!roomId && r.rooms[0]) setRoomId(r.rooms[0].id);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const tick = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dayStart = useMemo(() => {
    const d = new Date(selectedDate);
    d.setHours(DAY_START_HOUR, 0, 0, 0);
    return d;
  }, [selectedDate]);
  const dayEnd = useMemo(() => {
    const d = new Date(selectedDate);
    d.setHours(DAY_END_HOUR, 0, 0, 0);
    return d;
  }, [selectedDate]);

  const dayBookingsByRoom = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of bookings) {
      const bs = new Date(b.startAt);
      const be = new Date(b.endAt);
      if (be <= dayStart || bs >= dayEnd) continue;
      const arr = map.get(b.roomId) ?? [];
      arr.push(b);
      map.set(b.roomId, arr);
    }
    return map;
  }, [bookings, dayStart, dayEnd]);

  function blockStyle(b: Booking) {
    const startMs = Math.max(new Date(b.startAt).getTime(), dayStart.getTime());
    const endMs = Math.min(new Date(b.endAt).getTime(), dayEnd.getTime());
    const top = ((startMs - dayStart.getTime()) / 60_000) * PX_PER_MIN;
    const height = ((endMs - startMs) / 60_000) * PX_PER_MIN;
    return { top: `${top}px`, height: `${height}px` };
  }

  function handleSlotClick(
    e: React.MouseEvent<HTMLDivElement>,
    rId: string,
  ) {
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const minutesFromDayStart = Math.max(
      0,
      Math.floor(y / PX_PER_MIN / SNAP_MIN) * SNAP_MIN,
    );
    const start = new Date(dayStart);
    start.setMinutes(start.getMinutes() + minutesFromDayStart);
    const end = new Date(start);
    end.setHours(end.getHours() + 1);
    if (end > dayEnd) end.setTime(dayEnd.getTime());
    setRoomId(rId);
    setStartAt(toLocalInput(start));
    setEndAt(toLocalInput(end));
    setError(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          roomId,
          bookedBy,
          purpose,
          startAt: new Date(startAt).toISOString(),
          endAt: new Date(endAt).toISOString(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Error al reservar");
        return;
      }
      setPurpose("");
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  async function cancel(id: number) {
    if (!confirm("¿Cancelar esta reserva?")) return;
    const res = await fetch(`/api/bookings/${id}`, { method: "DELETE" });
    if (res.ok) await load();
  }

  const isToday = sameDay(selectedDate, now);
  const nowOffsetPx = useMemo(() => {
    if (!isToday) return null;
    const minutes = (now.getTime() - dayStart.getTime()) / 60_000;
    if (minutes < 0 || minutes > (DAY_END_HOUR - DAY_START_HOUR) * 60)
      return null;
    return minutes * PX_PER_MIN;
  }, [isToday, now, dayStart]);

  const upcoming = useMemo(
    () =>
      [...bookings]
        .filter((b) => new Date(b.endAt) > now)
        .sort(
          (a, b) =>
            new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
        )
        .slice(0, 20),
    [bookings, now],
  );

  function statusOf(rId: string): {
    label: string;
    tone: "free" | "busy" | "soon";
  } {
    const list = bookings.filter((b) => b.roomId === rId);
    const current = list.find(
      (b) => new Date(b.startAt) <= now && new Date(b.endAt) > now,
    );
    if (current) {
      return {
        label: `Ocupada hasta ${formatTime(new Date(current.endAt))}`,
        tone: "busy",
      };
    }
    const next = list
      .filter((b) => new Date(b.startAt) > now)
      .sort(
        (a, b) =>
          new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
      )[0];
    if (next) {
      const minutes = Math.round(
        (new Date(next.startAt).getTime() - now.getTime()) / 60_000,
      );
      if (minutes <= 30) {
        return { label: `Próxima en ${minutes} min`, tone: "soon" };
      }
    }
    return { label: "Disponible", tone: "free" };
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-700 sm:text-2xl">
              Salas de reunión
            </h1>
            <p className="text-sm text-muted-foreground">
              Disponibilidad y reservas en tiempo real
            </p>
          </div>
        </div>
      </header>

      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {loading && rooms.length === 0
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={`${cardClass} h-24 animate-pulse`} />
            ))
          : rooms.map((r) => {
              const s = statusOf(r.id);
              const tone =
                s.tone === "busy"
                  ? {
                      pillBg: "bg-red-50",
                      pillText: "text-red-600",
                      dot: "bg-red-500",
                      ring: "ring-red-100",
                    }
                  : s.tone === "soon"
                    ? {
                        pillBg: "bg-amber-50",
                        pillText: "text-amber-600",
                        dot: "bg-amber-500",
                        ring: "ring-amber-100",
                      }
                    : {
                        pillBg: "bg-emerald-50",
                        pillText: "text-emerald-600",
                        dot: "bg-emerald-500",
                        ring: "ring-emerald-100",
                      };
              return (
                <div key={r.id} className={`${cardClass} p-4`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="line-clamp-2 text-sm font-semibold leading-tight text-slate-700">
                      {r.name}
                    </div>
                    <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      {formatCapacity(r.capacity)} pers.
                    </span>
                  </div>
                  <div
                    className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-medium ring-1 ring-inset ${tone.pillBg} ${tone.pillText} ${tone.ring}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                    {s.label}
                  </div>
                </div>
              );
            })}
      </section>

      <section className={`${cardClass} mb-8 overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedDate(addDays(selectedDate, -1))}
              className={btnIcon}
              aria-label="Día anterior"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <button
              onClick={() => setSelectedDate(startOfDay(new Date()))}
              className={btnOutline}
            >
              Hoy
            </button>
            <button
              onClick={() => setSelectedDate(addDays(selectedDate, 1))}
              className={btnIcon}
              aria-label="Día siguiente"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
            <input
              type="date"
              value={`${selectedDate.getFullYear()}-${pad(selectedDate.getMonth() + 1)}-${pad(selectedDate.getDate())}`}
              onChange={(e) => {
                const [y, m, d] = e.target.value.split("-").map(Number);
                if (y && m && d) setSelectedDate(startOfDay(new Date(y, m - 1, d)));
              }}
              className="ml-1 rounded-md border border-input bg-background px-2 py-1 text-sm text-slate-700 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="text-sm font-semibold capitalize text-slate-600">
            {formatLongDate(selectedDate)}
          </div>
        </div>

        <div className="overflow-x-auto">
          <div
            className="grid min-w-[760px]"
            style={{
              gridTemplateColumns: `64px repeat(${rooms.length}, minmax(140px, 1fr))`,
            }}
          >
            <div className="border-b border-r border-border bg-slate-25" />
            {rooms.map((r) => (
              <div
                key={r.id}
                className="border-b border-l border-border bg-slate-25 px-3 py-2"
              >
                <div className="line-clamp-2 text-xs font-semibold leading-tight text-slate-700">
                  {r.name}
                </div>
                <div className="mt-0.5 text-[10px] font-medium text-muted-foreground">
                  {formatCapacity(r.capacity)} pers.
                </div>
              </div>
            ))}

            <div
              className="border-r border-border bg-background"
              style={{ height: `${HOURS.length * HOUR_HEIGHT}px` }}
            >
              {HOURS.map((h) => (
                <div
                  key={h}
                  className="relative -mt-2 pr-2 text-right text-[10px] font-medium text-slate-400"
                  style={{ height: `${HOUR_HEIGHT}px` }}
                >
                  {pad(h)}:00
                </div>
              ))}
            </div>

            {rooms.map((r) => {
              const list = dayBookingsByRoom.get(r.id) ?? [];
              return (
                <div
                  key={r.id}
                  onClick={(e) => handleSlotClick(e, r.id)}
                  className="relative cursor-pointer border-l border-border bg-background transition-colors hover:bg-blue-25"
                  style={{ height: `${HOURS.length * HOUR_HEIGHT}px` }}
                >
                  {HOURS.map((h, idx) => (
                    <div
                      key={h}
                      className="absolute inset-x-0 border-t border-slate-100"
                      style={{ top: `${idx * HOUR_HEIGHT}px` }}
                    />
                  ))}

                  {nowOffsetPx !== null && (
                    <div
                      className="pointer-events-none absolute inset-x-0 z-10"
                      style={{ top: `${nowOffsetPx}px` }}
                    >
                      <div className="relative h-px bg-red-500">
                        <span className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-red-500" />
                      </div>
                    </div>
                  )}

                  {list.map((b) => (
                    <div
                      key={b.id}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute left-1 right-1 z-[1] overflow-hidden rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] leading-tight text-blue-700 shadow-sm transition-shadow hover:shadow-md dark:border-blue-700 dark:bg-blue-900/30 dark:text-blue-100"
                      style={blockStyle(b)}
                      title={`${b.bookedBy}${b.purpose ? " — " + b.purpose : ""}\n${formatTime(new Date(b.startAt))}–${formatTime(new Date(b.endAt))}`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0">
                          <div className="truncate font-semibold">
                            {b.bookedBy}
                          </div>
                          <div className="truncate text-[10px] text-blue-600/80">
                            {formatTime(new Date(b.startAt))}–
                            {formatTime(new Date(b.endAt))}
                            {b.purpose ? ` · ${b.purpose}` : ""}
                          </div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            cancel(b.id);
                          }}
                          className="shrink-0 rounded text-[12px] text-blue-500 hover:text-red-600"
                          aria-label="Cancelar reserva"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
        <div className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
          Tip: haz clic en un espacio libre del calendario para reservar.
        </div>
      </section>

      <section className={`${cardClass} mb-8 p-6`}>
        <div className="mb-5 flex flex-col gap-1">
          <h2 className={cardTitleClass}>Nueva reserva</h2>
          <p className="text-sm text-muted-foreground">
            Reserva una sala para una franja horaria.
          </p>
        </div>
        <form
          ref={formRef}
          onSubmit={submit}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Sala</span>
            <select
              required
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className={inputClass}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({formatCapacity(r.capacity)} pers.)
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Reservado por</span>
            <input
              required
              value={bookedBy}
              onChange={(e) => setBookedBy(e.target.value)}
              placeholder="Tu nombre"
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Inicio</span>
            <input
              required
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Fin</span>
            <input
              required
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className={labelClass}>Motivo (opcional)</span>
            <input
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Ej: Sync producto"
              className={inputClass}
            />
          </label>
          {error && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600 sm:col-span-2">
              {error}
            </p>
          )}
          <div className="sm:col-span-2">
            <button type="submit" disabled={submitting} className={btnPrimary}>
              {submitting ? "Guardando..." : "Reservar"}
            </button>
          </div>
        </form>
      </section>

      <section>
        <h2 className={`${cardTitleClass} mb-4`}>Próximas reservas</h2>
        {upcoming.length === 0 ? (
          <div className={`${cardClass} px-4 py-6 text-center text-sm text-muted-foreground`}>
            No hay próximas reservas.
          </div>
        ) : (
          <ul className={`${cardClass} divide-y divide-border overflow-hidden`}>
            {upcoming.map((b) => {
              const room = rooms.find((r) => r.id === b.roomId);
              return (
                <li
                  key={b.id}
                  className="flex items-center justify-between gap-4 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                      <span className="truncate">{room?.name ?? b.roomId}</span>
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-primary">
                        {b.bookedBy}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {new Intl.DateTimeFormat("es-CL", {
                        weekday: "short",
                        day: "2-digit",
                        month: "short",
                      }).format(new Date(b.startAt))}{" "}
                      · {formatTime(new Date(b.startAt))}–
                      {formatTime(new Date(b.endAt))}
                      {b.purpose ? ` — ${b.purpose}` : ""}
                    </div>
                  </div>
                  <button
                    onClick={() => cancel(b.id)}
                    className="rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-100"
                  >
                    Cancelar
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
