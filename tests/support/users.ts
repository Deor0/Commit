import bcrypt from "bcryptjs";
import { ensureHomeTab } from "@/lib/server/auth/users";
import type { Queryable } from "@/lib/server/db/types";

export const TEST_PASSWORD = "correct horse battery";

/** Insert a user directly (cheap bcrypt cost) with a home tab, and return its id. */
export async function createTestUser(
  db: Queryable,
  options: { email?: string; timezone?: string } = {},
): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    "INSERT INTO users (email, password_hash, timezone) VALUES ($1, $2, $3) RETURNING id",
    [options.email ?? "owner@example.com", await bcrypt.hash(TEST_PASSWORD, 4), options.timezone ?? "UTC"],
  );
  await ensureHomeTab(db, rows[0].id);
  return rows[0].id;
}

/** A 1×1 PNG. */
export const PNG_BYTES = new Uint8Array(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  ),
);
