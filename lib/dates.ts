/**
 * Calendar-day helpers. A "day" is a local calendar date in the owner's time
 * zone, written as `YYYY-MM-DD`. Day arithmetic runs on UTC midnights so it
 * never trips over daylight-saving changes.
 */

export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const MINUTES_PER_DAY = 24 * 60;

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

function parts(timeZone: string, at: Date): Record<string, string> {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const result: Record<string, string> = {};
  for (const part of formatter.formatToParts(at)) result[part.type] = part.value;
  return result;
}

/** The local calendar day at `at` in `timeZone`, as `YYYY-MM-DD`. */
export function localDay(timeZone: string, at: Date): string {
  const p = parts(timeZone, at);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Minutes since local midnight at `at` in `timeZone` (0–1439). */
export function localMinutes(timeZone: string, at: Date): number {
  const p = parts(timeZone, at);
  return (Number(p.hour) % 24) * 60 + Number(p.minute);
}

function toUtc(day: string): number {
  const [year, month, date] = day.split("-").map(Number);
  return Date.UTC(year, month - 1, date);
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(day: string, amount: number): string {
  return fromUtc(toUtc(day) + amount * 86_400_000);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(day: string): number {
  return new Date(toUtc(day)).getUTCDay();
}

/** "HH:MM" (24-hour) to minutes since midnight, or null when not a valid time. */
export function parseTimeOfDay(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Minutes since midnight to "HH:MM". */
export function formatTimeOfDay(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Minutes since midnight to a friendly "8:00 pm". */
export function formatClock(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h < 12 ? "am" : "pm";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** A duration in minutes as "2h 46m" / "46m". */
export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Sat, Dec 6" for a `YYYY-MM-DD` day. */
export function formatDay(day: string): string {
  const [, month, date] = day.split("-").map(Number);
  return `${WEEKDAYS[weekday(day)]}, ${MONTHS[month - 1]} ${date}`;
}
