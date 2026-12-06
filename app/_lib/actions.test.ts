import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listEntries } from "@/lib/server/entries";
import { getHomeTab, listTabs } from "@/lib/server/tabs";
import { createTestDb, type TestDb } from "@/tests/support/db";
import { createTestUser, PNG_BYTES } from "@/tests/support/users";

/** Server Actions end to end: Postgres in-process, the Auth.js session mocked. */

const state: { db?: TestDb; userId?: string | null } = {};

vi.mock("@/auth", () => ({
  auth: async () => (state.userId ? { user: { id: state.userId }, expires: "2099-01-01T00:00:00Z" } : null),
}));
vi.mock("@/lib/server/context", () => ({ getDb: () => state.db }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { to });
  },
}));

const actions = await import("./actions");

function form(values: Record<string, string | Blob>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

async function redirectTarget(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return (error as { to: string }).to;
  }
  throw new Error("expected a redirect");
}

let db: TestDb;
let userId: string;
let homeId: string;

beforeEach(async () => {
  db = await createTestDb();
  userId = await createTestUser(db);
  homeId = (await getHomeTab(db, userId))!.id;
  state.db = db;
  state.userId = userId;
});

afterEach(async () => {
  await db.close();
});

describe("signed out", () => {
  beforeEach(() => {
    state.userId = null;
  });

  it("refuses to create entries or tabs", async () => {
    expect(await actions.createEntryAction({}, form({ tabId: homeId, note: "hi" }))).toEqual({
      error: "Sign in to continue",
    });
    expect(await actions.createTabAction({}, form({ name: "Run", color: "#5BE37D" }))).toEqual({
      error: "Sign in to continue",
    });
    expect(await listEntries(db, userId, homeId)).toEqual([]);
    expect(await listTabs(db, userId)).toHaveLength(1);
  });

  it("refuses deletes, settings, and notice changes", async () => {
    await expect(actions.deleteEntryAction(form({ entryId: homeId }))).rejects.toThrow("Sign in to continue");
    await expect(actions.markNoticesReadAction(form({ key: "x" }))).rejects.toThrow("Sign in to continue");
    expect(await actions.deleteTabAction({}, form({ tabId: homeId, confirm: "home" }))).toEqual({
      error: "Sign in to continue",
    });
    expect(await actions.updateSettingsAction({}, form({ timezone: "UTC" }))).toEqual({
      error: "Sign in to continue",
    });
  });
});

describe("createEntryAction", () => {
  it("saves a home journal note with a photo", async () => {
    const photo = new Blob([PNG_BYTES], { type: "image/png" });
    const result = await actions.createEntryAction({}, form({ tabId: homeId, note: "A good day.", photo }));
    expect(result.saved).toEqual(expect.any(Number));
    const entries = await listEntries(db, userId, homeId);
    expect(entries).toMatchObject([{ note: "A good day.", hasPhoto: true }]);
  });

  it("ignores an empty file input and reports empty entries", async () => {
    const empty = new Blob([], { type: "application/octet-stream" });
    expect(await actions.createEntryAction({}, form({ tabId: homeId, note: "", photo: empty }))).toEqual({
      error: "Add a photo, a description, or a note",
    });
  });

  it("cannot write to another owner's tab", async () => {
    state.userId = await createTestUser(db, { email: "other@example.com" });
    expect(await actions.createEntryAction({}, form({ tabId: homeId, note: "sneaky" }))).toEqual({
      error: "That tab does not exist",
    });
  });
});

describe("tab actions", () => {
  it("creates a tab and lands on it", async () => {
    const to = await redirectTarget(
      actions.createTabAction(
        {},
        form({ name: "NeetCode 150", icon: "💻", color: "#7AA2FF", rule: "1 problem", nudgeOn: "on", nudgeTime: "20:00" }),
      ),
    );
    expect(to).toBe("/t/neetcode-150");
    const tab = (await listTabs(db, userId)).find((t) => t.slug === "neetcode-150");
    expect(tab).toMatchObject({ name: "NeetCode 150", nudgeMinutes: 20 * 60 });
  });

  it("drops the nudge when the toggle is off", async () => {
    await redirectTarget(actions.createTabAction({}, form({ name: "Read", color: "#5BC8E3", nudgeTime: "20:00" })));
    expect((await listTabs(db, userId)).find((t) => t.slug === "read")?.nudgeMinutes).toBeNull();
  });

  it("deletes a tab only after typing its branch name", async () => {
    await redirectTarget(actions.createTabAction({}, form({ name: "Guitar", color: "#B392F0" })));
    const tab = (await listTabs(db, userId)).find((t) => t.slug === "guitar")!;
    expect(await actions.deleteTabAction({}, form({ tabId: tab.id, confirm: "nope" }))).toEqual({
      error: "Type guitar to confirm",
    });
    expect(await redirectTarget(actions.deleteTabAction({}, form({ tabId: tab.id, confirm: "guitar" })))).toBe("/");
    expect((await listTabs(db, userId)).map((t) => t.slug)).toEqual(["home"]);
  });
});

describe("updateSettingsAction", () => {
  it("saves the time zone and the journal nudge", async () => {
    const result = await actions.updateSettingsAction(
      {},
      form({ timezone: "Asia/Kathmandu", nudgeOn: "on", nudgeTime: "21:30" }),
    );
    expect(result.saved).toEqual(expect.any(Number));
    const { rows } = await db.query<{ timezone: string }>("SELECT timezone FROM users WHERE id = $1", [userId]);
    expect(rows[0].timezone).toBe("Asia/Kathmandu");
    expect((await getHomeTab(db, userId))?.nudgeMinutes).toBe(21 * 60 + 30);
  });

  it("rejects an unknown time zone", async () => {
    expect(await actions.updateSettingsAction({}, form({ timezone: "Mars/Base" }))).toEqual({
      error: "Pick a time zone from the list",
    });
  });
});
