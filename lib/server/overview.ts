import { localDay, localMinutes } from "@/lib/dates";
import { deriveNotices, type Notice } from "@/lib/notices";
import { computeStreak, todayStatus, type StreakStats, type TodayStatus } from "@/lib/streak";
import type { User } from "./auth/users";
import type { Queryable } from "./db/types";
import { entryDayCounts } from "./entries";
import { listTabs, type Tab } from "./tabs";

/** Everything the signed-in shell and the home page need: tabs with live streaks, and notices. */

export interface TabSummary {
  tab: Tab;
  stats: StreakStats;
  status: TodayStatus;
  /** Entries per day, for the history grid. */
  dayCounts: Map<string, number>;
  /** Total entries ever. */
  entries: number;
}

export interface Overview {
  today: string;
  nowMinutes: number;
  home: TabSummary | null;
  goals: TabSummary[];
  notices: Notice[];
  unread: number;
}

export function summarize(tab: Tab, dayCounts: Map<string, number>, today: string, nowMinutes: number): TabSummary {
  const stats = computeStreak(dayCounts.keys(), today);
  let entries = 0;
  for (const count of dayCounts.values()) entries += count;
  return {
    tab,
    stats,
    status: todayStatus(stats, { nudgeMinutes: tab.nudgeMinutes, nowMinutes }),
    dayCounts,
    entries,
  };
}

export async function readNoticeKeys(db: Queryable, userId: string): Promise<Set<string>> {
  const { rows } = await db.query<{ key: string }>("SELECT key FROM notice_reads WHERE user_id = $1", [userId]);
  return new Set(rows.map((row) => row.key));
}

export async function markNoticesRead(db: Queryable, userId: string, keys: string[]): Promise<void> {
  const clean = [...new Set(keys.filter((key) => typeof key === "string" && key !== "" && key.length <= 200))];
  if (clean.length === 0) return;
  await db.query(
    `INSERT INTO notice_reads (user_id, key) SELECT $1, unnest($2::text[]) ON CONFLICT DO NOTHING`,
    [userId, clean],
  );
}

export async function loadOverview(db: Queryable, user: User, now: Date = new Date()): Promise<Overview> {
  const today = localDay(user.timezone, now);
  const nowMinutes = localMinutes(user.timezone, now);
  const [tabs, counts, readKeys] = await Promise.all([
    listTabs(db, user.id),
    entryDayCounts(db, user.id),
    readNoticeKeys(db, user.id),
  ]);

  const summaries = tabs.map((tab) => summarize(tab, counts.get(tab.id) ?? new Map(), today, nowMinutes));
  const notices = deriveNotices(
    summaries.map((summary) => ({
      tabId: summary.tab.id,
      kind: summary.tab.kind,
      slug: summary.tab.slug,
      name: summary.tab.name,
      color: summary.tab.color,
      stats: summary.stats,
      status: summary.status,
    })),
    { today, nowMinutes, readKeys },
  );

  return {
    today,
    nowMinutes,
    home: summaries.find((summary) => summary.tab.kind === "home") ?? null,
    goals: summaries.filter((summary) => summary.tab.kind === "goal"),
    notices,
    unread: notices.filter((notice) => !notice.read).length,
  };
}
