import { NextRequest, NextResponse } from "next/server";
import {
  createBooking,
  hasOverlap,
  listBookingsBetween,
} from "@/lib/db";
import { getRoom } from "@/lib/rooms";

export const dynamic = "force-dynamic";

function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");

  const now = new Date();
  const from = fromParam ? new Date(fromParam) : startOfDay(now);
  const to = toParam
    ? new Date(toParam)
    : new Date(startOfDay(now).getTime() + 7 * 24 * 60 * 60 * 1000);

  const bookings = listBookingsBetween(from.toISOString(), to.toISOString());
  return NextResponse.json({ bookings });
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const { roomId, bookedBy, purpose, startAt, endAt } =
    (body ?? {}) as Record<string, unknown>;

  if (typeof roomId !== "string" || !getRoom(roomId)) {
    return NextResponse.json({ error: "Sala inválida" }, { status: 400 });
  }
  if (typeof bookedBy !== "string" || !bookedBy.trim()) {
    return NextResponse.json(
      { error: "Nombre del responsable es requerido" },
      { status: 400 },
    );
  }
  if (typeof startAt !== "string" || typeof endAt !== "string") {
    return NextResponse.json(
      { error: "Fechas inválidas" },
      { status: 400 },
    );
  }

  const start = new Date(startAt);
  const end = new Date(endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return NextResponse.json({ error: "Fechas inválidas" }, { status: 400 });
  }
  if (end <= start) {
    return NextResponse.json(
      { error: "La hora de fin debe ser posterior al inicio" },
      { status: 400 },
    );
  }

  const startIso = start.toISOString();
  const endIso = end.toISOString();

  if (hasOverlap(roomId, startIso, endIso)) {
    return NextResponse.json(
      { error: "La sala ya está reservada en ese horario" },
      { status: 409 },
    );
  }

  const booking = createBooking({
    roomId,
    bookedBy: bookedBy.trim(),
    purpose:
      typeof purpose === "string" && purpose.trim() ? purpose.trim() : null,
    startAt: startIso,
    endAt: endIso,
  });

  return NextResponse.json({ booking }, { status: 201 });
}
