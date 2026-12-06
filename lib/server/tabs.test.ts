import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/tests/support/db";
import { createTestUser } from "@/tests/support/users";
import { NotFoundError, ValidationError } from "./errors";
import {
  createTab,
  deleteTab,
  getHomeTab,
  getTabBySlug,
  listTabs,
  parseTabInput,
  updateHomeNudge,
  updateTab,
} from "./tabs";

let db: TestDb;
let userId: string;

beforeEach(async () => {
  db = await createTestDb();
  userId = await createTestUser(db);
});

afterEach(async () => {
  await db.close();
});

describe("parseTabInput", () => {
  it("normalizes valid input", () => {
    expect(
      parseTabInput({ name: " NeetCode 150 ", icon: "💻", color: "#7aa2ff", rule: " 1 problem ", nudgeTime: "20:00" }),
    ).toEqual({ name: "NeetCode 150", icon: "💻", color: "#7AA2FF", rule: "1 problem", nudgeTime: "20:00" });
  });

  it("treats a blank nudge time as no nudge and defaults the icon", () => {
    expect(parseTabInput({ name: "Read", color: "#5BC8E3", nudgeTime: "" })).toMatchObject({
      icon: "🎯",
      nudgeTime: null,
      rule: "",
    });
  });

  it("rejects bad names, colours, and times", () => {
    expect(() => parseTabInput({ name: "", color: "#5BC8E3" })).toThrow(ValidationError);
    expect(() => parseTabInput({ name: "🎸", color: "#5BC8E3" })).toThrow("letter or number");
    expect(() => parseTabInput({ name: "Run", color: "#FF6B6B" })).toThrow("colours");
    expect(() => parseTabInput({ name: "Run", color: "#5BC8E3", nudgeTime: "8pm" })).toThrow("20:00");
  });
});

describe("tabs", () => {
  it("starts with only the fixed home tab", async () => {
    const tabs = await listTabs(db, userId);
    expect(tabs.map((tab) => [tab.kind, tab.slug])).toEqual([["home", "home"]]);
  });

  it("creates goal tabs with branch-like, unique slugs", async () => {
    const input = parseTabInput({ name: "Morning run", color: "#5BE37D", nudgeTime: "20:00" });
    const first = await createTab(db, userId, input);
    const second = await createTab(db, userId, input);
    const reserved = await createTab(db, userId, parseTabInput({ name: "Home", color: "#5BE37D" }));
    expect([first.slug, second.slug, reserved.slug]).toEqual(["morning-run", "morning-run-2", "home-2"]);
    expect(first.nudgeMinutes).toBe(20 * 60);
    expect((await listTabs(db, userId)).map((tab) => tab.slug)).toEqual([
      "home",
      "morning-run",
      "morning-run-2",
      "home-2",
    ]);
  });

  it("keeps tabs private to their owner", async () => {
    const tab = await createTab(db, userId, parseTabInput({ name: "Guitar", color: "#B392F0" }));
    const otherId = await createTestUser(db, { email: "other@example.com" });
    expect(await getTabBySlug(db, otherId, "guitar")).toBeNull();
    const input = parseTabInput({ name: "Mine now", color: "#B392F0" });
    await expect(updateTab(db, otherId, tab.id, input)).rejects.toBeInstanceOf(NotFoundError);
    await expect(deleteTab(db, otherId, tab.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("renames the slug with the name and clears the nudge", async () => {
    const tab = await createTab(db, userId, parseTabInput({ name: "Guitar", color: "#B392F0", nudgeTime: "21:00" }));
    const updated = await updateTab(db, userId, tab.id, parseTabInput({ name: "Guitar scales", color: "#B392F0" }));
    expect(updated).toMatchObject({ slug: "guitar-scales", name: "Guitar scales", nudgeMinutes: null });
  });

  it("never deletes or edits the home tab as a goal", async () => {
    const home = await getHomeTab(db, userId);
    await expect(deleteTab(db, userId, home!.id)).rejects.toBeInstanceOf(NotFoundError);
    await updateHomeNudge(db, userId, "21:30");
    expect((await getHomeTab(db, userId))?.nudgeMinutes).toBe(21 * 60 + 30);
    await updateHomeNudge(db, userId, null);
    expect((await getHomeTab(db, userId))?.nudgeMinutes).toBeNull();
  });
});
