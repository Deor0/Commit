import { minutesLeftToday, type StreakStats, type TodayStatus } from "./streak";

/**
 * In-app notifications, derived from streak state rather than stored. A
 * notice's key is stable for the event it describes, so marking it read
 * (stored by key) survives reloads and a new event gets a new key.
 */

export interface NoticeSource {
  tabId: string;
  kind: "home" | "goal";
  slug: string;
  name: string;
  color: string;
  stats: StreakStats;
  status: TodayStatus;
}

export type Notice =
  | {
      key: string;
      kind: "at_risk";
      tab: Pick<NoticeSource, "tabId" | "kind" | "slug" | "name" | "color">;
      streak: number;
      minutesLeft: number;
      read: boolean;
    }
  | {
      key: string;
      kind: "lost";
      tab: Pick<NoticeSource, "tabId" | "kind" | "slug" | "name" | "color">;
      /** The run that was broken. */
      brokenRun: number;
      best: number;
      /** The last day that was kept before the miss. */
      lastDay: string;
      read: boolean;
    };

export function deriveNotices(
  sources: NoticeSource[],
  options: { today: string; nowMinutes: number; readKeys: ReadonlySet<string> },
): Notice[] {
  const notices: Notice[] = [];
  for (const source of sources) {
    const tab = { tabId: source.tabId, kind: source.kind, slug: source.slug, name: source.name, color: source.color };
    if (source.status === "at_risk") {
      const key = `at_risk:${source.tabId}:${options.today}`;
      notices.push({
        key,
        kind: "at_risk",
        tab,
        streak: source.stats.current,
        minutesLeft: minutesLeftToday(options.nowMinutes),
        read: options.readKeys.has(key),
      });
    } else if (source.status === "lost" && source.stats.lastDay !== null) {
      const key = `lost:${source.tabId}:${source.stats.lastDay}`;
      notices.push({
        key,
        kind: "lost",
        tab,
        brokenRun: source.stats.brokenRun,
        best: source.stats.best,
        lastDay: source.stats.lastDay,
        read: options.readKeys.has(key),
      });
    }
  }
  // At-risk first (still saveable), then the biggest losses.
  return notices.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "at_risk" ? -1 : 1;
    if (a.kind === "at_risk" && b.kind === "at_risk") return b.streak - a.streak;
    if (a.kind === "lost" && b.kind === "lost") return b.brokenRun - a.brokenRun;
    return 0;
  });
}
