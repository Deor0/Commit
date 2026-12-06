import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/tests/support/db";
import { createTestUser } from "@/tests/support/users";
import { migrate } from "./migrate";

let db: TestDb;

beforeEach(async () => {
  db = await createTestDb();
});

afterEach(async () => {
  await db.close();
});

describe("schema", () => {
  it("records every migration and is safe to re-run", async () => {
    const { rows } = await db.query<{ name: string }>("SELECT name FROM schema_migrations ORDER BY name");
    expect(rows.map((row) => row.name)).toEqual(["0001_init.sql"]);
    expect(await migrate(db)).toEqual([]);
  });

  it("refuses empty entries and a second home tab", async () => {
    const userId = await createTestUser(db);
    const { rows } = await db.query<{ id: string }>("SELECT id FROM tabs WHERE user_id = $1", [userId]);
    await expect(
      db.query("INSERT INTO entries (user_id, tab_id, local_date) VALUES ($1, $2, '2026-12-06')", [userId, rows[0].id]),
    ).rejects.toThrow();
    await expect(
      db.query("INSERT INTO tabs (user_id, kind, slug, name, color) VALUES ($1, 'home', 'home-2', 'Home', '#5BE37D')", [
        userId,
      ]),
    ).rejects.toThrow();
  });
});
