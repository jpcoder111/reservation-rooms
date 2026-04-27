import { NextResponse } from "next/server";
import { ROOMS } from "@/lib/rooms";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ rooms: ROOMS });
}
