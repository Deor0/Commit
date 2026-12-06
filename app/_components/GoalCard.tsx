import Link from "next/link";
import type { TabSummary } from "@/lib/server/overview";
import { Ring } from "./Ring";
import { StatusLine } from "./StatusLine";

/** A goal tab on the home grid: its ring, branch name, and today's state. */
export function GoalCard({ summary, nowMinutes }: { summary: TabSummary; nowMinutes: number }) {
  const { tab, stats, status } = summary;
  return (
    <Link href={`/t/${tab.slug}`} className={`goal-card card is-${status}`} style={{ "--tab": tab.color } as React.CSSProperties}>
      <Ring
        value={stats.current}
        status={status}
        color={tab.color}
        size={76}
        stroke={7}
        label={`${tab.name}: ${stats.current} day streak, ${status.replace("_", " ")}`}
      />
      <div className="goal-card-body">
        <p className="goal-card-name">
          <span aria-hidden="true">{tab.icon}</span> {tab.name}
        </p>
        <p className="branch code">⎇ {tab.slug}</p>
        <StatusLine status={status} stats={stats} nowMinutes={nowMinutes} nudgeMinutes={tab.nudgeMinutes} />
        <p className="goal-card-best code muted">best {stats.best}d</p>
      </div>
    </Link>
  );
}
