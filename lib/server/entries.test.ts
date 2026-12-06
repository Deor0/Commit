import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/tests/support/db";
import { createTestUser, PNG_BYTES } from "@/tests/support/users";
import { createEntry, deleteEntry, entryDayCounts, listEntries } from "./entries";
import { NotFoundError, ValidationError } from "./errors";
import { loadOverview, markNoticesRead } from "./overview";
import { MAX_PHOTO_BYTES, readPhoto } from "./photos";
import { createTab, getHomeTab, parseTabInput } from "./tabs";

let db: TestDb;
let userId: string;
let tabId: string;

const goal = parseTabInput({ name: "Morning run", icon: "🏃", color: "#5be37d", rule: "Any run", nudgeTime: "20:00" });

beforeEach(async () => {
  db = await createTestDb();
  userId = await createTestUser(db, { timezone: "America/New_York" });
  tabId = (await createTab(db, userId, goal)).id;
});

afterEach(async () => {
  await db.close();
});

describe("createEntry", () => {
  it("stores a description-only entry for today in the owner's time zone", async () => {
    // 03:30 UTC on Dec 7 is still Dec 6 in New York.
    const entry = await createEntry(
      db,
      { userId, tabId, description: "  5 km easy  " },
      new Date("2026-12-07T03:30:00Z"),
    );
    expect(entry).toMatchObject({ tabId, day: "2026-12-06", description: "5 km easy", note: null, hasPhoto: false });
  });

  it("accepts any mix of photo, description, and note", async () => {
    const entry = await createEntry(db, { userId, tabId, note: "Felt good.\nLegs heavy.", photo: PNG_BYTES });
    expect(entry).toMatchObject({ note: "Felt good.\nLegs heavy.", description: null, hasPhoto: true });
    const photo = await readPhoto(db, userId, entry.id);
    expect(photo?.type).toBe("image/png");
    expect(Buffer.from(photo!.bytes).equals(Buffer.from(PNG_BYTES))).toBe(true);
  });

  it("rejects an empty entry", async () => {
    await expect(createEntry(db, { userId, tabId, description: "  ", note: "" })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("rejects photos that are too big or not images", async () => {
    const big = new Uint8Array(MAX_PHOTO_BYTES + 1);
    big.set(PNG_BYTES);
    await expect(createEntry(db, { userId, tabId, photo: big })).rejects.toThrow("at most 3 MB");
    await expect(createEntry(db, { userId, tabId, photo: new TextEncoder().encode("<svg/>") })).rejects.toThrow(
      "JPEG, PNG, WebP, or GIF",
    );
    expect(await listEntries(db, userId, tabId)).toEqual([]);
  });

  it("rejects multi-line descriptions and over-long text", async () => {
    await expect(createEntry(db, { userId, tabId, description: "a\nb" })).rejects.toThrow("one line");
    await expect(createEntry(db, { userId, tabId, description: "x".repeat(281) })).rejects.toThrow("280");
  });

  it("refuses another user's tab", async () => {
    const otherId = await createTestUser(db, { email: "other@example.com" });
    await expect(createEntry(db, { userId: otherId, tabId, description: "sneaky" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(createEntry(db, { userId, tabId: "not-a-uuid", description: "x" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("feeds the streak: several entries in a day count once", async () => {
    await createEntry(db, { userId, tabId, description: "a" }, new Date("2026-12-05T15:00:00Z"));
    await createEntry(db, { userId, tabId, description: "b" }, new Date("2026-12-06T15:00:00Z"));
    await createEntry(db, { userId, tabId, description: "c" }, new Date("2026-12-06T16:00:00Z"));
    const counts = (await entryDayCounts(db, userId)).get(tabId);
    expect(Object.fromEntries(counts!)).toEqual({ "2026-12-05": 1, "2026-12-06": 2 });
  });
});

describe("deleteEntry", () => {
  it("deletes the owner's entry and its photo only", async () => {
    const entry = await createEntry(db, { userId, tabId, photo: PNG_BYTES });
    const otherId = await createTestUser(db, { email: "other@example.com" });
    await expect(deleteEntry(db, otherId, entry.id)).rejects.toBeInstanceOf(NotFoundError);
    await deleteEntry(db, userId, entry.id);
    expect(await listEntries(db, userId, tabId)).toEqual([]);
    expect(await readPhoto(db, userId, entry.id)).toBeNull();
  });
});

describe("loadOverview", () => {
  it("derives streaks, today's status, and notices from entries", async () => {
    const home = await getHomeTab(db, userId);
    const guitar = await createTab(db, userId, parseTabInput({ name: "Guitar", color: "#B392F0", rule: "" }));
    // Morning run: Dec 4 + Dec 5, nothing yet on Dec 6 (nudge 20:00).
    await createEntry(db, { userId, tabId, description: "run" }, new Date("2026-12-04T15:00:00Z"));
    await createEntry(db, { userId, tabId, description: "run" }, new Date("2026-12-05T15:00:00Z"));
    // Guitar: Dec 1–3, then missed Dec 4 and 5.
    for (const day of ["01", "02", "03"]) {
      await createEntry(db, { userId, tabId: guitar.id, note: "practice" }, new Date(`2026-12-${day}T15:00:00Z`));
    }
    // Home note today.
    await createEntry(db, { userId, tabId: home!.id, note: "Today was good." }, new Date("2026-12-06T14:00:00Z"));

    // 21:14 in New York on Dec 6.
    const now = new Date("2026-12-07T02:14:00Z");
    const user = { id: userId, email: "owner@example.com", name: null, timezone: "America/New_York" };
    const overview = await loadOverview(db, user, now);

    expect(overview.today).toBe("2026-12-06");
    expect(overview.home).toMatchObject({ status: "done", stats: { current: 1 }, entries: 1 });
    const bySlug = Object.fromEntries(overview.goals.map((summary) => [summary.tab.slug, summary]));
    expect(bySlug["morning-run"]).toMatchObject({ status: "at_risk", stats: { current: 2, best: 2 } });
    expect(bySlug["guitar"]).toMatchObject({ status: "lost", stats: { current: 0, best: 3, brokenRun: 3 } });
    expect(overview.notices.map((notice) => notice.kind)).toEqual(["at_risk", "lost"]);
    expect(overview.unread).toBe(2);

    await markNoticesRead(db, userId, [overview.notices[1].key]);
    expect((await loadOverview(db, user, now)).unread).toBe(1);

    // Logging today clears the at-risk notice.
    await createEntry(db, { userId, tabId, description: "run" }, now);
    const after = await loadOverview(db, user, now);
    expect(after.goals.find((summary) => summary.tab.slug === "morning-run")).toMatchObject({
      status: "done",
      stats: { current: 3 },
    });
    expect(after.notices.map((notice) => notice.kind)).toEqual(["lost"]);
  });
});
