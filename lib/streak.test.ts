import { describe, expect, it } from "vitest";
import { computeStreak, minutesLeftToday, todayStatus } from "./streak";

const TODAY = "2026-12-06";

/** Consecutive days ending at `last` (inclusive), oldest first. */
function run(last: string, length: number): string[] {
  const days: string[] = [];
  const end = Date.parse(`${last}T00:00:00Z`);
  for (let i = length - 1; i >= 0; i -= 1) days.push(new Date(end - i * 86_400_000).toISOString().slice(0, 10));
  return days;
}

describe("computeStreak", () => {
  it("is all zero with no entries", () => {
    expect(computeStreak([], TODAY)).toEqual({
      current: 0,
      best: 0,
      days: 0,
      todayDone: false,
      lastDay: null,
      brokenRun: 0,
    });
  });

  it("counts a run ending today", () => {
    const stats = computeStreak(run(TODAY, 12), TODAY);
    expect(stats).toMatchObject({ current: 12, best: 12, days: 12, todayDone: true, lastDay: TODAY, brokenRun: 0 });
  });

  it("keeps the streak alive while today is still open", () => {
    const stats = computeStreak(run("2026-12-05", 31), TODAY);
    expect(stats).toMatchObject({ current: 31, best: 31, todayDone: false, lastDay: "2026-12-05", brokenRun: 0 });
  });

  it("resets to 0 after one missed calendar day, and keeps best", () => {
    // Kept Nov 18 – Dec 4, missed Dec 5; today is Dec 6 with nothing yet.
    const stats = computeStreak(run("2026-12-04", 17), TODAY);
    expect(stats).toMatchObject({ current: 0, best: 17, todayDone: false, lastDay: "2026-12-04", brokenRun: 17 });
  });

  it("starts again at 1 after a reset", () => {
    const stats = computeStreak([...run("2026-12-04", 17), TODAY], TODAY);
    expect(stats).toMatchObject({ current: 1, best: 17, todayDone: true, brokenRun: 0 });
  });

  it("has no freezes or weekend skips: a single gap splits the runs", () => {
    const days = [...run("2026-11-20", 30), ...run("2026-12-06", 15)];
    expect(computeStreak(days, TODAY)).toMatchObject({ current: 15, best: 30, days: 45 });
  });

  it("counts a day once no matter how many entries it has", () => {
    expect(computeStreak([TODAY, TODAY, "2026-12-05", "2026-12-05"], TODAY)).toMatchObject({
      current: 2,
      days: 2,
    });
  });

  it("does not depend on input order", () => {
    const days = run(TODAY, 10).reverse();
    expect(computeStreak(days, TODAY).current).toBe(10);
  });

  it("crosses month and year boundaries", () => {
    expect(computeStreak(run("2027-01-02", 5), "2027-01-02")).toMatchObject({ current: 5, best: 5 });
    expect(computeStreak(run("2028-03-01", 3), "2028-03-01").current).toBe(3); // 2028-02-29 is a leap day
  });

  it("ignores days after today for the current streak but keeps them in best", () => {
    // Possible right after moving the time zone west.
    const stats = computeStreak([...run("2026-12-05", 2), "2026-12-07"], TODAY);
    expect(stats).toMatchObject({ current: 2, lastDay: "2026-12-05", todayDone: false, days: 3 });
  });

  it("reports the broken run as the run that ended on the last kept day", () => {
    const days = [...run("2026-11-01", 40), ...run("2026-11-30", 3)];
    expect(computeStreak(days, TODAY)).toMatchObject({ current: 0, best: 40, brokenRun: 3, lastDay: "2026-11-30" });
  });
});

describe("todayStatus", () => {
  const evening = 20 * 60 + 30;
  const morning = 9 * 60;

  it("is done once today has an entry", () => {
    const stats = computeStreak([TODAY], TODAY);
    expect(todayStatus(stats, { nudgeMinutes: 20 * 60, nowMinutes: evening })).toBe("done");
  });

  it("is new before anything is logged", () => {
    expect(todayStatus(computeStreak([], TODAY), { nudgeMinutes: 20 * 60, nowMinutes: evening })).toBe("new");
  });

  it("is open while the streak is alive and the nudge time has not passed", () => {
    const stats = computeStreak(run("2026-12-05", 4), TODAY);
    expect(todayStatus(stats, { nudgeMinutes: 20 * 60, nowMinutes: morning })).toBe("open");
    expect(todayStatus(stats, { nudgeMinutes: null, nowMinutes: evening })).toBe("open");
  });

  it("is at risk once the nudge time passes with no entry today", () => {
    const stats = computeStreak(run("2026-12-05", 4), TODAY);
    expect(todayStatus(stats, { nudgeMinutes: 20 * 60, nowMinutes: 20 * 60 })).toBe("at_risk");
  });

  it("is lost after a missed day, whatever the nudge time", () => {
    const stats = computeStreak(run("2026-12-04", 17), TODAY);
    expect(todayStatus(stats, { nudgeMinutes: 20 * 60, nowMinutes: evening })).toBe("lost");
    expect(todayStatus(stats, { nudgeMinutes: null, nowMinutes: morning })).toBe("lost");
  });
});

describe("minutesLeftToday", () => {
  it("counts down to local midnight", () => {
    expect(minutesLeftToday(21 * 60 + 14)).toBe(166);
    expect(minutesLeftToday(0)).toBe(1440);
  });
});
