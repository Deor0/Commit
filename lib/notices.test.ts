import { describe, expect, it } from "vitest";
import { buildHistory } from "./history";
import { entryKinds, shortHash, slugify } from "./format";
import { deriveNotices, type NoticeSource } from "./notices";
import { computeStreak, todayStatus } from "./streak";

const TODAY = "2026-12-06";
const NOW = 21 * 60 + 14;

function source(tabId: string, days: string[], nudgeMinutes: number | null): NoticeSource {
  const stats = computeStreak(days, TODAY);
  return {
    tabId,
    kind: "goal",
    slug: tabId,
    name: tabId,
    color: "#5BC8E3",
    stats,
    status: todayStatus(stats, { nudgeMinutes, nowMinutes: NOW }),
  };
}

describe("deriveNotices", () => {
  const sources = [
    source("neetcode", ["2026-12-04", "2026-12-05"], 20 * 60),
    source("guitar", ["2026-12-02", "2026-12-03", "2026-12-04"], null),
    source("run", [TODAY], 20 * 60),
    source("read", ["2026-12-05"], 22 * 60),
    source("fresh", [], 20 * 60),
  ];

  it("raises at-risk (nudge passed, nothing today) and lost (a missed day) notices only", () => {
    const notices = deriveNotices(sources, { today: TODAY, nowMinutes: NOW, readKeys: new Set() });
    expect(notices.map((notice) => [notice.kind, notice.tab.tabId])).toEqual([
      ["at_risk", "neetcode"],
      ["lost", "guitar"],
    ]);
    expect(notices[0]).toMatchObject({ key: "at_risk:neetcode:2026-12-06", streak: 2, minutesLeft: 166, read: false });
    expect(notices[1]).toMatchObject({ key: "lost:guitar:2026-12-04", brokenRun: 3, best: 3, read: false });
  });

  it("remembers read notices by key", () => {
    const notices = deriveNotices(sources, {
      today: TODAY,
      nowMinutes: NOW,
      readKeys: new Set(["lost:guitar:2026-12-04"]),
    });
    expect(notices.find((notice) => notice.kind === "lost")?.read).toBe(true);
    expect(notices.find((notice) => notice.kind === "at_risk")?.read).toBe(false);
  });
});

describe("buildHistory", () => {
  it("lays out weeks ending with today's week and marks kept, missed, and future days", () => {
    const counts = new Map([
      ["2026-12-01", 1],
      ["2026-12-02", 3],
      ["2026-12-04", 2],
    ]);
    const columns = buildHistory(counts, { today: "2026-12-03", weeks: 2, startDay: "2026-12-01" });
    expect(columns).toHaveLength(2);
    expect(columns[1][0].day).toBe("2026-11-29"); // Sunday of today's week
    const byDay = new Map(columns.flat().map((square) => [square.day, square]));
    expect(byDay.get("2026-11-30")?.state).toBe("before");
    expect(byDay.get("2026-12-01")).toMatchObject({ state: "kept", level: 1 });
    expect(byDay.get("2026-12-02")).toMatchObject({ state: "kept", level: 3 });
    expect(byDay.get("2026-12-03")?.state).toBe("empty");
    expect(byDay.get("2026-12-04")?.state).toBe("future");
  });

  it("marks a gap after the first entry as missed", () => {
    const counts = new Map([
      ["2026-12-01", 1],
      ["2026-12-03", 1],
    ]);
    const days = new Map(
      buildHistory(counts, { today: "2026-12-03", weeks: 1, startDay: "2026-12-01" })
        .flat()
        .map((square) => [square.day, square.state]),
    );
    expect(days.get("2026-12-02")).toBe("missed");
  });
});

describe("format helpers", () => {
  it("makes branch-like slugs", () => {
    expect(slugify("Morning run")).toBe("morning-run");
    expect(slugify("  NeetCode 150!! ")).toBe("neetcode-150");
    expect(slugify("Café au lait")).toBe("cafe-au-lait");
    expect(slugify("🎸")).toBe("");
  });

  it("shortens entry ids like commit hashes", () => {
    expect(shortHash("a41f09c2-1111-4222-8333-444455556666")).toBe("a41f09c");
  });

  it("lists entry kinds in order", () => {
    expect(entryKinds({ hasPhoto: true, description: "x", note: null })).toEqual(["photo", "description"]);
  });
});
