/** Small display helpers for the git vocabulary. */

/** A short, commit-style hash for an entry id (first 7 hex characters of its UUID). */
export function shortHash(id: string): string {
  return id.replace(/-/g, "").slice(0, 7);
}

export const RESERVED_SLUGS = new Set(["home", "new", "settings", "inbox"]);
export const SLUG_MAX_LENGTH = 40;

/** A branch-like name for a tab: "Morning run!" → "morning-run". Empty when nothing usable remains. */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, "");
}

/** Entry content kinds, in display order: "photo, description, note". */
export function entryKinds(entry: { hasPhoto: boolean; description: string | null; note: string | null }): string[] {
  const kinds: string[] = [];
  if (entry.hasPhoto) kinds.push("photo");
  if (entry.description) kinds.push("description");
  if (entry.note) kinds.push("note");
  return kinds;
}

/** "8:41 pm" for an instant, in the owner's time zone. */
export function formatTime(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", hour12: true })
    .format(at)
    .replace(/\s?([AP])M$/i, (_match, letter: string) => ` ${letter.toLowerCase()}m`);
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
