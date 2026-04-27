"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Capacity = { min: number; max: number };
type Room = { id: string; name: string; capacity: Capacity };

function formatCapacity(c: Capacity): string {
  return c.min === c.max ? `${c.min}` : `${c.min}-${c.max}`;
}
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
    const minutes =
      (now.getTime() - dayStart.getTime()) / 60_000;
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
    <main className="mx-auto max-w-7xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight">
          Salas de reunión
        </h1>
        <p className="text-sm text-zinc-500">
          Disponibilidad y reservas en tiempo real
        </p>
      </header>

      <section className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {loading && rooms.length === 0
          ? Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
              />
            ))
          : rooms.map((r) => {
              const s = statusOf(r.id);
              const dotClass =
                s.tone === "busy"
                  ? "bg-red-500"
                  : s.tone === "soon"
                    ? "bg-amber-500"
                    : "bg-emerald-500";
              return (
                <div
                  key={r.id}
                  className="rounded-lg border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="line-clamp-2 text-sm font-medium leading-tight">
                      {r.name}
                    </div>
                    <span className="shrink-0 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      {formatCapacity(r.capacity)} pers.
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                    <span className="text-xs text-zinc-500">{s.label}</span>
                  </div>
                </div>
              );
            })}
      </section>

      <section className="mb-8 rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedDate(addDays(selectedDate, -1))}
              className="rounded-md border border-zinc-300 px-2 py-1 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              aria-label="Día anterior"
            >
              ←
            </button>
            <button
              onClick={() => setSelectedDate(startOfDay(new Date()))}
              className="rounded-md border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Hoy
            </button>
            <button
              onClick={() => setSelectedDate(addDays(selectedDate, 1))}
              className="rounded-md border border-zinc-300 px-2 py-1 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              aria-label="Día siguiente"
            >
              →
            </button>
            <input
              type="date"
              value={`${selectedDate.getFullYear()}-${pad(selectedDate.getMonth() + 1)}-${pad(selectedDate.getDate())}`}
              onChange={(e) => {
                const [y, m, d] = e.target.value.split("-").map(Number);
                if (y && m && d) {
                  const nd = new Date(y, m - 1, d);
                  setSelectedDate(startOfDay(nd));
                }
              }}
              className="ml-1 rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
          <div className="text-sm font-medium capitalize text-zinc-600 dark:text-zinc-300">
            {formatLongDate(selectedDate)}
          </div>
        </div>

        <div className="overflow-x-auto">
          <div
            className="grid min-w-[720px]"
            style={{
              gridTemplateColumns: `64px repeat(${rooms.length}, minmax(140px, 1fr))`,
            }}
          >
            <div className="sticky left-0 z-10 border-r border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900" />
            {rooms.map((r) => (
              <div
                key={r.id}
                className="border-b border-l border-zinc-200 bg-zinc-50 px-2 py-2 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-900"
              >
                <span className="line-clamp-2 leading-tight">{r.name}</span>
                <span className="mt-0.5 block text-[10px] font-normal text-zinc-500">
                  {formatCapacity(r.capacity)} pers.
                </span>
              </div>
            ))}

            <div
              className="sticky left-0 z-10 border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
              style={{ height: `${HOURS.length * HOUR_HEIGHT}px` }}
            >
              {HOURS.map((h) => (
                <div
                  key={h}
                  className="relative -mt-2 pr-2 text-right text-[10px] text-zinc-400"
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
                  className="relative cursor-pointer border-l border-zinc-200 dark:border-zinc-800"
                  style={{ height: `${HOURS.length * HOUR_HEIGHT}px` }}
                >
                  {HOURS.map((h, idx) => (
                    <div
                      key={h}
                      className="absolute left-0 right-0 border-t border-zinc-100 dark:border-zinc-800"
                      style={{ top: `${idx * HOUR_HEIGHT}px` }}
                    />
                  ))}

                  {nowOffsetPx !== null && (
                    <div
                      className="pointer-events-none absolute left-0 right-0 z-10"
                      style={{ top: `${nowOffsetPx}px` }}
                    >
                      <div className="h-px bg-red-500" />
                    </div>
                  )}

                  {list.map((b) => (
                    <div
                      key={b.id}
                      onClick={(e) => {
                        e.stopPropagation();
                      }}
                      className="absolute left-1 right-1 overflow-hidden rounded-md border border-blue-300 bg-blue-100 px-2 py-1 text-[11px] leading-tight text-blue-900 shadow-sm dark:border-blue-700 dark:bg-blue-900/40 dark:text-blue-100"
                      style={blockStyle(b)}
                      title={`${b.bookedBy}${b.purpose ? " — " + b.purpose : ""}\n${formatTime(new Date(b.startAt))}–${formatTime(new Date(b.endAt))}`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0">
                          <div className="truncate font-medium">
                            {b.bookedBy}
                          </div>
                          <div className="truncate text-[10px] opacity-80">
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
                          className="shrink-0 text-[10px] text-red-600 hover:underline"
                          aria-label="Cancelar reserva"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
        <div className="px-4 py-2 text-xs text-zinc-500">
          Tip: haz clic en un espacio libre del calendario para reservar a esa
          hora.
        </div>
      </section>

      <section className="mb-10 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-4 text-lg font-medium">Nueva reserva</h2>
        <form
          ref={formRef}
          onSubmit={submit}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">Sala</span>
            <select
              required
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({formatCapacity(r.capacity)} pers.)
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">
              Reservado por
            </span>
            <input
              required
              value={bookedBy}
              onChange={(e) => setBookedBy(e.target.value)}
              placeholder="Tu nombre"
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">Inicio</span>
            <input
              required
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">Fin</span>
            <input
              required
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-zinc-600 dark:text-zinc-400">
              Motivo (opcional)
            </span>
            <input
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Ej: Sync producto"
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </label>
          {error && (
            <p className="text-sm text-red-600 sm:col-span-2">{error}</p>
          )}
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
            >
              {submitting ? "Guardando..." : "Reservar"}
            </button>
          </div>
        </form>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-medium">Próximas reservas</h2>
        {upcoming.length === 0 ? (
          <p className="text-sm text-zinc-500">No hay próximas reservas.</p>
        ) : (
          <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {upcoming.map((b) => {
              const room = rooms.find((r) => r.id === b.roomId);
              return (
                <li
                  key={b.id}
                  className="flex items-center justify-between gap-4 px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-medium">
                      {room?.name ?? b.roomId}
                      <span className="ml-2 font-normal text-zinc-500">
                        · {b.bookedBy}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-500">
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
                    className="text-xs text-red-600 hover:underline"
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
