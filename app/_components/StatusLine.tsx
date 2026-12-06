import { formatClock, formatDuration } from "@/lib/dates";
import { minutesLeftToday, type StreakStats, type TodayStatus } from "@/lib/streak";

/** Today's state for a tab in git words: committed, at risk, or "fatal: streak broken". */
export function StatusLine({
  status,
  stats,
  nowMinutes,
  nudgeMinutes,
}: {
  status: TodayStatus;
  stats: StreakStats;
  nowMinutes: number;
  nudgeMinutes: number | null;
}) {
  switch (status) {
    case "done":
      return (
        <p className="status status-done">
          <span aria-hidden="true">✓</span> committed today
        </p>
      );
    case "at_risk":
      return (
        <p className="status status-risk">
          <span className="code">warning:</span> at risk · {formatDuration(minutesLeftToday(nowMinutes))} left
        </p>
      );
    case "lost":
      return (
        <p className="status status-lost">
          <span className="code">fatal:</span> streak broken · {stats.brokenRun}d → 0d
        </p>
      );
    case "new":
      return <p className="status status-open">no commits yet</p>;
    case "open":
      return (
        <p className="status status-open">
          open · {nudgeMinutes !== null ? `nudge at ${formatClock(nudgeMinutes)}` : "commit before midnight"}
        </p>
      );
  }
}
