import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

export type BookingRow = {
  id: number;
  room_id: string;
  booked_by: string;
  purpose: string | null;
  start_at: string;
  end_at: string;
  created_at: string;
};

export type Booking = {
  id: number;
  roomId: string;
  bookedBy: string;
  purpose: string | null;
  startAt: string;
  endAt: string;
};

let dbInstance: Database.Database | null = null;

function getDb(): Database.Database {
  if (dbInstance) return dbInstance;

  const dbPath =
    process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "rooms.db");
  const dataDir = path.dirname(dbPath);
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id TEXT NOT NULL,
      booked_by TEXT NOT NULL,
      purpose TEXT,
      start_at TEXT NOT NULL,
      end_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_bookings_room_time
      ON bookings(room_id, start_at, end_at);
  `);

  dbInstance = db;
  return db;
}

function rowToBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    roomId: row.room_id,
    bookedBy: row.booked_by,
    purpose: row.purpose,
    startAt: row.start_at,
    endAt: row.end_at,
  };
}

export function listBookingsBetween(fromIso: string, toIso: string): Booking[] {
  const rows = getDb()
    .prepare<[string, string], BookingRow>(
      `SELECT * FROM bookings
       WHERE end_at > ? AND start_at < ?
       ORDER BY start_at ASC`,
    )
    .all(fromIso, toIso);
  return rows.map(rowToBooking);
}

export function hasOverlap(
  roomId: string,
  startIso: string,
  endIso: string,
): boolean {
  const row = getDb()
    .prepare<[string, string, string], { count: number }>(
      `SELECT COUNT(*) as count FROM bookings
       WHERE room_id = ? AND end_at > ? AND start_at < ?`,
    )
    .get(roomId, startIso, endIso);
  return (row?.count ?? 0) > 0;
}

export function createBooking(input: {
  roomId: string;
  bookedBy: string;
  purpose: string | null;
  startAt: string;
  endAt: string;
}): Booking {
  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO bookings (room_id, booked_by, purpose, start_at, end_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(
      input.roomId,
      input.bookedBy,
      input.purpose,
      input.startAt,
      input.endAt,
    );
  const row = db
    .prepare<[number | bigint], BookingRow>(`SELECT * FROM bookings WHERE id = ?`)
    .get(result.lastInsertRowid);
  return rowToBooking(row!);
}

export function deleteBooking(id: number): boolean {
  const result = getDb().prepare(`DELETE FROM bookings WHERE id = ?`).run(id);
  return result.changes > 0;
}
