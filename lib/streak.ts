import { addDays, MINUTES_PER_DAY } from "./dates";

/**
 * Streak math. Streaks are strict and always derived from the days that have
 * entries, never from stored counters, so they cannot drift:
 *
 * - A day counts when it has at least one entry.
 * - The current streak is the run of consecutive counted days ending today,
 *   or ending yesterday while today is still open.
 * - A calendar day with no entry breaks the streak: once yesterday has no
 *   entry and today has none yet, the current streak is 0.
 * - The best streak is the longest run ever, so a reset never erases it.
 */

export interface StreakStats {
  /** Consecutive counted days ending today (or yesterday while today is open). */
  current: number;
  /** Longest run of consecutive counted days, ever. */
  best: number;
  /** Number of distinct counted days. */
  days: number;
  /** Whether today already has an entry. */
  todayDone: boolean;
  /** Most recent counted day on or before today, or null. */
  lastDay: string | null;
  /** When the streak is broken: the length of the run that ended on `lastDay`. Otherwise 0. */
  brokenRun: number;
}

function runEndingAt(set: Set<string>, day: string): number {
  let length = 0;
  let cursor = day;
  while (set.has(cursor)) {
    length += 1;
    cursor = addDays(cursor, -1);
  }
  return length;
}

/**
 * Compute streak stats from the days that have entries. Days after `today`
 * (possible right after a time-zone change) count toward `best` and `days`
 * but never toward the current streak.
 */
export function computeStreak(entryDays: Iterable<string>, today: string): StreakStats {
  const set = new Set(entryDays);
  const sorted = [...set].sort();

  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of sorted) {
    run = previous !== null && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }

  const pastOrToday = sorted.filter((day) => day <= today);
  const lastDay = pastOrToday.at(-1) ?? null;
  const yesterday = addDays(today, -1);
  const todayDone = set.has(today);

  let current = 0;
  if (todayDone) current = runEndingAt(set, today);
  else if (set.has(yesterday)) current = runEndingAt(set, yesterday);

  const brokenRun = current === 0 && lastDay !== null ? runEndingAt(set, lastDay) : 0;

  return { current, best, days: set.size, todayDone, lastDay, brokenRun };
}

/**
 * Today's state for one tab:
 * - `done`: today has an entry.
 * - `open`: the streak is alive and today is not logged yet.
 * - `at_risk`: like open, but the tab's nudge time has passed.
 * - `lost`: the streak was broken by a missed day (best is kept).
 * - `new`: nothing has ever been logged.
 */
export type TodayStatus = "done" | "open" | "at_risk" | "lost" | "new";

export function todayStatus(
  stats: StreakStats,
  options: { nudgeMinutes: number | null; nowMinutes: number },
): TodayStatus {
  if (stats.todayDone) return "done";
  if (stats.lastDay === null) return "new";
  if (stats.current === 0) return "lost";
  if (options.nudgeMinutes !== null && options.nowMinutes >= options.nudgeMinutes) return "at_risk";
  return "open";
}

/** Minutes left before local midnight ends today. */
export function minutesLeftToday(nowMinutes: number): number {
  return Math.max(0, MINUTES_PER_DAY - nowMinutes);
}
