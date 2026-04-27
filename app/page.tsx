"use client";

import { useEffect, useMemo, useState } from "react";

type Room = { id: string; name: string; capacity: number };
type Booking = {
  id: number;
  roomId: string;
  bookedBy: string;
  purpose: string | null;
  startAt: string;
  endAt: string;
};

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function nextHour(d: Date): Date {
  const copy = new Date(d);
  copy.setMinutes(0, 0, 0);
  copy.setHours(copy.getHours() + 1);
  return copy;
}

function formatRange(start: string, end: string): string {
  const s = new Date(start);
  const e = new Date(end);
  const sameDay = s.toDateString() === e.toDateString();
  const dateFmt = new Intl.DateTimeFormat("es-CL", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
  const timeFmt = new Intl.DateTimeFormat("es-CL", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return sameDay
    ? `${dateFmt.format(s)} · ${timeFmt.format(s)}–${timeFmt.format(e)}`
    : `${dateFmt.format(s)} ${timeFmt.format(s)} → ${dateFmt.format(e)} ${timeFmt.format(e)}`;
}

export default function Home() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [error, setError] = useState<string | null>(null);

  const [roomId, setRoomId] = useState<string>("");
  const [bookedBy, setBookedBy] = useState("");
  const [purpose, setPurpose] = useState("");
  const [startAt, setStartAt] = useState(() => toLocalInput(nextHour(new Date())));
  const [endAt, setEndAt] = useState(() => {
    const e = nextHour(new Date());
    e.setHours(e.getHours() + 1);
    return toLocalInput(e);
  });
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [r, b] = await Promise.all([
        fetch("/api/rooms").then((res) => res.json()),
        fetch("/api/bookings").then((res) => res.json()),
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

  const bookingsByRoom = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of bookings) {
      const arr = map.get(b.roomId) ?? [];
      arr.push(b);
      map.set(b.roomId, arr);
    }
    return map;
  }, [bookings]);

  function statusOf(roomId: string): {
    label: string;
    tone: "free" | "busy" | "soon";
    until?: Date;
  } {
    const list = bookingsByRoom.get(roomId) ?? [];
    const current = list.find(
      (b) => new Date(b.startAt) <= now && new Date(b.endAt) > now,
    );
    if (current) {
      return { label: "Ocupada", tone: "busy", until: new Date(current.endAt) };
    }
    const upcoming = list
      .filter((b) => new Date(b.startAt) > now)
      .sort(
        (a, b) =>
          new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
      )[0];
    if (upcoming) {
      const start = new Date(upcoming.startAt);
      const minutes = Math.round((start.getTime() - now.getTime()) / 60_000);
      if (minutes <= 30) {
        return { label: `Próxima en ${minutes} min`, tone: "soon", until: start };
      }
    }
    return { label: "Disponible", tone: "free" };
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

  const sortedBookings = useMemo(
    () =>
      [...bookings].sort(
        (a, b) =>
          new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
      ),
    [bookings],
  );

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">
          Salas de reunión
        </h1>
        <p className="text-sm text-zinc-500">
          Reserva y disponibilidad en tiempo real
        </p>
      </header>

      <section className="mb-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {loading && rooms.length === 0
          ? Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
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
                  className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex items-start justify-between">
                    <h3 className="font-medium">{r.name}</h3>
                    <span className="text-xs text-zinc-500">
                      {r.capacity} pers.
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                    <span className="text-sm">{s.label}</span>
                  </div>
                  {s.until && (
                    <div className="mt-1 text-xs text-zinc-500">
                      hasta{" "}
                      {new Intl.DateTimeFormat("es-CL", {
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(s.until)}
                    </div>
                  )}
                </div>
              );
            })}
      </section>

      <section className="mb-10 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-4 text-lg font-medium">Nueva reserva</h2>
        <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">Reservado por</span>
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
        {sortedBookings.length === 0 ? (
          <p className="text-sm text-zinc-500">
            No hay reservas en los próximos 7 días.
          </p>
        ) : (
          <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {sortedBookings.map((b) => {
              const room = rooms.find((r) => r.id === b.roomId);
              const isPast = new Date(b.endAt) < now;
              return (
                <li
                  key={b.id}
                  className={`flex items-center justify-between gap-4 px-4 py-3 ${
                    isPast ? "opacity-50" : ""
                  }`}
                >
                  <div>
                    <div className="text-sm font-medium">
                      {room?.name ?? b.roomId}
                      <span className="ml-2 font-normal text-zinc-500">
                        · {b.bookedBy}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-500">
                      {formatRange(b.startAt, b.endAt)}
                      {b.purpose ? ` — ${b.purpose}` : ""}
                    </div>
                  </div>
                  {!isPast && (
                    <button
                      onClick={() => cancel(b.id)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Cancelar
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
