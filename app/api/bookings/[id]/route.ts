import { NextRequest, NextResponse } from "next/server";
import { deleteBooking } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }
  const ok = deleteBooking(numericId);
  if (!ok) {
    return NextResponse.json(
      { error: "Reserva no encontrada" },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true });
}
