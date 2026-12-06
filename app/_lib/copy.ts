import type { TabSummary } from "@/lib/server/overview";

/** The composer's commit-style hint: what this entry does to the streak. */
export function commitHint(summary: TabSummary): string {
  if (summary.stats.todayDone) return "Already committed today · this adds to it";
  const next = summary.stats.current + 1;
  return `Counts as today's commit · ${summary.stats.current} → ${next} ${next === 1 ? "day" : "days"}`;
}
