import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEntry } from "@/lib/server/entries";
import { getHomeTab } from "@/lib/server/tabs";
import { createTestDb, type TestDb } from "@/tests/support/db";
import { createTestUser, PNG_BYTES } from "@/tests/support/users";

/** The photo route: owner only, with the Auth.js session mocked. */

const state: { db?: TestDb; userId?: string | null } = {};

vi.mock("@/auth", () => ({
  auth: async () => (state.userId ? { user: { id: state.userId }, expires: "2099-01-01T00:00:00Z" } : null),
}));
vi.mock("@/lib/server/context", () => ({ getDb: () => state.db }));

const { GET } = await import("./photos/[entryId]/route");

let db: TestDb;
let userId: string;
let entryId: string;

function get(id: string) {
  return GET(new Request(`http://localhost:3000/api/photos/${id}`), { params: Promise.resolve({ entryId: id }) });
}

beforeEach(async () => {
  db = await createTestDb();
  userId = await createTestUser(db);
  const home = await getHomeTab(db, userId);
  entryId = (await createEntry(db, { userId, tabId: home!.id, photo: PNG_BYTES })).id;
  state.db = db;
  state.userId = userId;
});

afterEach(async () => {
  await db.close();
});

describe("GET /api/photos/:entryId", () => {
  it("serves the owner's photo with its sniffed type", async () => {
    const response = await get(entryId);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toContain("private");
    expect(Buffer.from(await response.arrayBuffer()).equals(Buffer.from(PNG_BYTES))).toBe(true);
  });

  it("answers 401 without a session", async () => {
    state.userId = null;
    const response = await get(entryId);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: { code: "unauthorized", message: "Sign in to continue" } });
  });

  it("hides other people's photos and unknown ids behind 404", async () => {
    state.userId = await createTestUser(db, { email: "other@example.com" });
    expect((await get(entryId)).status).toBe(404);
    state.userId = userId;
    expect((await get("not-a-uuid")).status).toBe(404);
    expect((await get("00000000-0000-4000-8000-000000000000")).status).toBe(404);
  });
});
