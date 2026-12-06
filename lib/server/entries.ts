import { z } from "zod";
import { localDay } from "@/lib/dates";
import type { Db, Queryable } from "./db/types";
import { NotFoundError, ValidationError } from "./errors";
import { savePhoto, validatePhoto } from "./photos";

/**
 * Entries: one commit on a tab. Any mix of photo, description, and note is
 * fine, and any entry on a day counts as that day's commit. Entries always
 * count for "today" in the owner's time zone; there is no backdating, which
 * is what keeps strict streaks honest.
 */

export const DESCRIPTION_MAX = 280;
export const NOTE_MAX = 10_000;

export interface Entry {
  id: string;
  tabId: string;
  day: string;
  description: string | null;
  note: string | null;
  hasPhoto: boolean;
  createdAt: Date;
}

type EntryRow = {
  id: string;
  tab_id: string;
  day: string;
  description: string | null;
  note: string | null;
  has_photo: boolean;
  created_at: Date;
};

const ENTRY_COLUMNS =
  "id, tab_id, to_char(local_date, 'YYYY-MM-DD') AS day, description, note, has_photo, created_at";

function toEntry(row: EntryRow): Entry {
  return {
    id: row.id,
    tabId: row.tab_id,
    day: row.day,
    description: row.description,
    note: row.note,
    hasPhoto: row.has_photo,
    createdAt: new Date(row.created_at),
  };
}

function cleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\r\n/g, "\n").trim();
  return trimmed === "" ? null : trimmed;
}

export interface NewEntry {
  userId: string;
  tabId: string;
  description?: unknown;
  note?: unknown;
  photo?: Uint8Array | null;
}

/** Add an entry for today (in the owner's time zone). Throws ValidationError or NotFoundError. */
export async function createEntry(db: Db, input: NewEntry, now: Date = new Date()): Promise<Entry> {
  const description = cleanText(input.description);
  const note = cleanText(input.note);
  const photo = input.photo && input.photo.byteLength > 0 ? input.photo : null;

  if (description && description.includes("\n")) throw new ValidationError("Keep the description to one line");
  if (description && description.length > DESCRIPTION_MAX) {
    throw new ValidationError(`Keep the description under ${DESCRIPTION_MAX} characters`);
  }
  if (note && note.length > NOTE_MAX) throw new ValidationError(`Keep the note under ${NOTE_MAX} characters`);
  if (!description && !note && !photo) throw new ValidationError("Add a photo, a description, or a note");
  const photoType = photo ? validatePhoto(photo) : null;
  if (!z.uuid().safeParse(input.tabId).success) throw new NotFoundError("That tab does not exist");

  return db.transaction(async (tx) => {
    const { rows: users } = await tx.query<{ timezone: string }>(
      `SELECT u.timezone FROM users u JOIN tabs t ON t.user_id = u.id
       WHERE u.id = $1 AND t.id = $2`,
      [input.userId, input.tabId],
    );
    if (!users[0]) throw new NotFoundError("That tab does not exist");
    const day = localDay(users[0].timezone, now);

    const { rows } = await tx.query<EntryRow>(
      `INSERT INTO entries (user_id, tab_id, local_date, description, note, has_photo, created_at)
       VALUES ($1, $2, $3::date, $4, $5, $6, $7)
       RETURNING ${ENTRY_COLUMNS}`,
      [input.userId, input.tabId, day, description, note, photo !== null, now],
    );
    const entry = toEntry(rows[0]);
    if (photo && photoType) {
      await savePhoto(tx, { entryId: entry.id, userId: input.userId, bytes: photo, type: photoType });
    }
    return entry;
  });
}

function entryCursor(entry: Entry): string {
  return `${entry.day}_${entry.createdAt.toISOString()}_${entry.id}`;
}

function parseCursor(cursor: string): { day: string; createdAt: string; id: string } | null {
  const [day, createdAt, id, ...rest] = cursor.split("_");
  if (rest.length > 0) return null;
  if (!z.iso.date().safeParse(day).success) return null;
  if (!z.iso.datetime().safeParse(createdAt).success) return null;
  if (!z.uuid().safeParse(id).success) return null;
  return { day, createdAt, id };
}

export async function listEntries(
  db: Queryable,
  userId: string,
  tabId: string,
  options: { limit?: number; beforeDay?: string; onDay?: string; olderThan?: string } = {},
): Promise<Entry[]> {
  const params: unknown[] = [userId, tabId];
  let where = "user_id = $1 AND tab_id = $2";
  if (options.onDay) {
    params.push(options.onDay);
    where += ` AND local_date = $${params.length}::date`;
  }
  if (options.beforeDay) {
    params.push(options.beforeDay);
    where += ` AND local_date < $${params.length}::date`;
  }
  if (options.olderThan !== undefined) {
    const cursor = parseCursor(options.olderThan);
    if (!cursor) return [];
    params.push(cursor.day, cursor.createdAt, cursor.id);
    const at = params.length;
    where += ` AND (local_date, date_trunc('milliseconds', created_at), id) <
      ($${at - 2}::date, $${at - 1}::timestamptz, $${at}::uuid)`;
  }
  params.push(options.limit ?? 50);
  const { rows } = await db.query<EntryRow>(
    `SELECT ${ENTRY_COLUMNS} FROM entries WHERE ${where}
     ORDER BY local_date DESC, date_trunc('milliseconds', created_at) DESC, id DESC LIMIT $${params.length}`,
    params,
  );
  return rows.map(toEntry);
}

/** One page of a tab's log, newest first, and the cursor for the next older page (null on the last page). */
export async function listEntryPage(
  db: Queryable,
  userId: string,
  tabId: string,
  options: { limit: number; beforeDay?: string; olderThan?: string },
): Promise<{ entries: Entry[]; nextCursor: string | null }> {
  const rows = await listEntries(db, userId, tabId, { ...options, limit: options.limit + 1 });
  const entries = rows.slice(0, options.limit);
  return { entries, nextCursor: rows.length > options.limit ? entryCursor(entries[entries.length - 1]) : null };
}

/** Delete one of the owner's entries (and its photo). Streaks recompute from what is left. */
export async function deleteEntry(db: Queryable, userId: string, entryId: string): Promise<void> {
  if (!z.uuid().safeParse(entryId).success) throw new NotFoundError("That entry does not exist");
  const { rows } = await db.query("DELETE FROM entries WHERE id = $1 AND user_id = $2 RETURNING id", [
    entryId,
    userId,
  ]);
  if (rows.length === 0) throw new NotFoundError("That entry does not exist");
}

/** Entry counts per tab per day, for streaks and the history grid. */
export async function entryDayCounts(db: Queryable, userId: string): Promise<Map<string, Map<string, number>>> {
  const { rows } = await db.query<{ tab_id: string; day: string; count: number | string }>(
    `SELECT tab_id, to_char(local_date, 'YYYY-MM-DD') AS day, count(*) AS count
     FROM entries WHERE user_id = $1 GROUP BY tab_id, local_date`,
    [userId],
  );
  const byTab = new Map<string, Map<string, number>>();
  for (const row of rows) {
    let days = byTab.get(row.tab_id);
    if (!days) {
      days = new Map();
      byTab.set(row.tab_id, days);
    }
    days.set(row.day, Number(row.count));
  }
  return byTab;
}
