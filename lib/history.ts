import { addDays, weekday } from "./dates";

/**
 * The squares-grid history: one column per week (Sunday first), one square
 * per day, ending with the week that contains today.
 */

export type SquareState = "future" | "before" | "empty" | "missed" | "kept";

export interface Square {
  day: string;
  count: number;
  /** 0 when no entry, 1–3 by entry count. */
  level: 0 | 1 | 2 | 3;
  state: SquareState;
}

export function buildHistory(
  counts: ReadonlyMap<string, number>,
  options: { today: string; weeks: number; startDay: string | null },
): Square[][] {
  const { today, weeks, startDay } = options;
  const lastSunday = addDays(today, -weekday(today));
  const firstDay = addDays(lastSunday, -(weeks - 1) * 7);

  const columns: Square[][] = [];
  for (let w = 0; w < weeks; w += 1) {
    const column: Square[] = [];
    for (let d = 0; d < 7; d += 1) {
      const day = addDays(firstDay, w * 7 + d);
      const count = counts.get(day) ?? 0;
      const level = (count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : 3) as Square["level"];
      let state: SquareState;
      if (day > today) state = "future";
      else if (count > 0) state = "kept";
      else if (startDay === null || day < startDay) state = "before";
      else if (day === today) state = "empty";
      else state = "missed";
      column.push({ day, count, level, state });
    }
    columns.push(column);
  }
  return columns;
}
