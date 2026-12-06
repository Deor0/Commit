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
    expect(await actions.createEntryAction({}, form({ tabId: homeId, note: "hi" }))).toMatchObject({
      error: "Sign in to continue",
    });
    expect(await actions.createTabAction({}, form({ name: "Run", color: "#5BE37D" }))).toMatchObject({
      error: "Sign in to continue",
    });
    expect(await listEntries(db, userId, homeId)).toEqual([]);
    expect(await listTabs(db, userId)).toHaveLength(1);
  });

  it("refuses deletes, settings, and notice changes", async () => {
    expect(await redirectTarget(actions.deleteEntryAction(form({ entryId: homeId })))).toBe("/signin");
    expect(await redirectTarget(actions.markNoticesReadAction(form({ key: "x" })))).toBe("/signin");
    expect(await actions.deleteTabAction({}, form({ tabId: homeId, confirm: "home" }))).toEqual({
      error: "Sign in to continue",
    });
    expect(await actions.updateSettingsAction({}, form({ timezone: "UTC" }))).toMatchObject({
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
    expect(await actions.createEntryAction({}, form({ tabId: homeId, note: "", photo: empty }))).toMatchObject({
      error: "Add a photo, a description, or a note",
    });
  });

  it("echoes the typed text back when an entry is rejected", async () => {
    const notImage = new Blob([new Uint8Array([1, 2, 3, 4])], { type: "image/gif" });
    const result = await actions.createEntryAction(
      {},
      form({ tabId: homeId, description: "Ran 5k", note: "A long note.", photo: notImage }),
    );
    expect(result.error).toEqual(expect.any(String));
    expect(result.values).toEqual({ description: "Ran 5k", note: "A long note." });
    expect(result.saved).toBeUndefined();
  });

  it("cannot write to another owner's tab", async () => {
    state.userId = await createTestUser(db, { email: "other@example.com" });
    expect(await actions.createEntryAction({}, form({ tabId: homeId, note: "sneaky" }))).toMatchObject({
      error: "That tab does not exist",
    });
  });
});

describe("deleteEntryAction", () => {
  it("treats deleting an already deleted entry as done", async () => {
    await actions.createEntryAction({}, form({ tabId: homeId, note: "Oops" }));
    const [entry] = await listEntries(db, userId, homeId);
    await actions.deleteEntryAction(form({ entryId: entry.id }));
    await expect(actions.deleteEntryAction(form({ entryId: entry.id }))).resolves.toBeUndefined();
    expect(await listEntries(db, userId, homeId)).toEqual([]);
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

  it("echoes what counts and the nudge time when a tab is rejected", async () => {
    expect(
      await actions.createTabAction(
        {},
        form({ name: "!!!", color: "#5BE37D", rule: "Any run", nudgeOn: "on", nudgeTime: "06:45" }),
      ),
    ).toMatchObject({ values: { rule: "Any run", nudgeTime: "06:45" } });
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
    expect(
      await actions.updateSettingsAction({}, form({ timezone: "Mars/Base", nudgeOn: "on", nudgeTime: "06:15" })),
    ).toEqual({
      error: "Pick a time zone from the list",
      values: { nudgeTime: "06:15" },
    });
  });
});
