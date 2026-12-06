import { z } from "zod";
import { formatTimeOfDay, parseTimeOfDay } from "@/lib/dates";
import { RESERVED_SLUGS, slugify } from "@/lib/format";
import { DEFAULT_TAB_ICON, TAB_COLORS, TAB_ICONS } from "@/lib/tab-style";
import type { Queryable } from "./db/types";
import { NotFoundError, ValidationError } from "./errors";

/** Tabs: the fixed home journal plus the goal tabs the owner adds. */

export interface Tab {
  id: string;
  kind: "home" | "goal";
  slug: string;
  name: string;
  icon: string;
  color: string;
  rule: string;
  /** Minutes after local midnight, or null for no nudge. */
  nudgeMinutes: number | null;
  createdAt: Date;
}

type TabRow = {
  id: string;
  kind: "home" | "goal";
  slug: string;
  name: string;
  icon: string;
  color: string;
  rule: string;
  nudge_time: string | null;
  created_at: Date;
};

const TAB_COLUMNS = "id, kind, slug, name, icon, color, rule, nudge_time::text AS nudge_time, created_at";

function toTab(row: TabRow): Tab {
  return {
    id: row.id,
    kind: row.kind,
    slug: row.slug,
    name: row.name,
    icon: row.icon,
    color: row.color,
    rule: row.rule,
    nudgeMinutes: row.nudge_time === null ? null : parseTimeOfDay(row.nudge_time),
    createdAt: new Date(row.created_at),
  };
}

const colorValues = TAB_COLORS.map((color) => color.value) as string[];

export const tabInputSchema = z.object({
  name: z
    .string({ error: "Name the tab" })
    .trim()
    .min(1, "Name the tab")
    .max(60, "Keep the name under 60 characters")
    .refine((name) => slugify(name) !== "", "Use at least one letter or number in the name"),
  icon: z.preprocess(
    (value) => (typeof value === "string" && value !== "" ? value : DEFAULT_TAB_ICON),
    z.string().refine((icon) => (TAB_ICONS as readonly string[]).includes(icon), "Pick one of the icons"),
  ),
  color: z.preprocess(
    (value) => (typeof value === "string" ? value.toUpperCase() : value),
    z.string({ error: "Pick a colour" }).refine((color) => colorValues.includes(color), "Pick one of the colours"),
  ),
  rule: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : ""),
    z.string().max(280, "Keep “what counts” under 280 characters"),
  ),
  /** "HH:MM", or empty for no nudge. */
  nudgeTime: z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? value.trim() : null),
    z
      .string()
      .nullable()
      .refine((value) => value === null || parseTimeOfDay(value) !== null, "Enter a time like 20:00"),
  ),
});

export type TabInput = z.infer<typeof tabInputSchema>;

/** Validate tab form input or throw a ValidationError with the first message. */
export function parseTabInput(input: unknown): TabInput {
  const parsed = tabInputSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError(parsed.error.issues[0]?.message ?? "Check the form");
  return parsed.data;
}

function nudgeParam(nudgeTime: string | null): string | null {
  const minutes = nudgeTime === null ? null : parseTimeOfDay(nudgeTime);
  return minutes === null ? null : formatTimeOfDay(minutes);
}

export async function listTabs(db: Queryable, userId: string): Promise<Tab[]> {
  const { rows } = await db.query<TabRow>(
    `SELECT ${TAB_COLUMNS} FROM tabs WHERE user_id = $1
     ORDER BY kind = 'home' DESC, position, created_at`,
    [userId],
  );
  return rows.map(toTab);
}

export async function getTabBySlug(db: Queryable, userId: string, slug: string): Promise<Tab | null> {
  const { rows } = await db.query<TabRow>(`SELECT ${TAB_COLUMNS} FROM tabs WHERE user_id = $1 AND slug = $2`, [
    userId,
    slug,
  ]);
  return rows[0] ? toTab(rows[0]) : null;
}

export async function getTabById(db: Queryable, userId: string, id: string): Promise<Tab | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { rows } = await db.query<TabRow>(`SELECT ${TAB_COLUMNS} FROM tabs WHERE user_id = $1 AND id = $2`, [
    userId,
    id,
  ]);
  return rows[0] ? toTab(rows[0]) : null;
}

export async function getHomeTab(db: Queryable, userId: string): Promise<Tab | null> {
  const { rows } = await db.query<TabRow>(
    `SELECT ${TAB_COLUMNS} FROM tabs WHERE user_id = $1 AND kind = 'home'`,
    [userId],
  );
  return rows[0] ? toTab(rows[0]) : null;
}

/** A free branch-like slug for `name`: "morning-run", then "morning-run-2", … */
async function freeSlug(db: Queryable, userId: string, name: string, exceptTabId?: string): Promise<string> {
  const base = slugify(name);
  const { rows } = await db.query<{ slug: string }>(
    "SELECT slug FROM tabs WHERE user_id = $1 AND id IS DISTINCT FROM $2",
    [userId, exceptTabId ?? null],
  );
  const taken = new Set(rows.map((row) => row.slug));
  const isFree = (slug: string) => !taken.has(slug) && !RESERVED_SLUGS.has(slug);
  if (isFree(base)) return base;
  for (let n = 2; ; n += 1) {
    const suffix = `-${n}`;
    const candidate = `${base.slice(0, 40 - suffix.length).replace(/-+$/, "")}${suffix}`;
    if (isFree(candidate)) return candidate;
  }
}

export async function createTab(db: Queryable, userId: string, input: TabInput): Promise<Tab> {
  const slug = await freeSlug(db, userId, input.name);
  const { rows } = await db.query<TabRow>(
    `INSERT INTO tabs (user_id, kind, slug, name, icon, color, rule, nudge_time, position)
     VALUES ($1, 'goal', $2, $3, $4, $5, $6, $7::time,
             (SELECT COALESCE(MAX(position), 0) + 1 FROM tabs WHERE user_id = $1))
     RETURNING ${TAB_COLUMNS}`,
    [userId, slug, input.name, input.icon, input.color, input.rule, nudgeParam(input.nudgeTime)],
  );
  return toTab(rows[0]);
}

/** Update a goal tab. Renaming also renames its branch slug. */
export async function updateTab(db: Queryable, userId: string, tabId: string, input: TabInput): Promise<Tab> {
  const tab = await getTabById(db, userId, tabId);
  if (!tab || tab.kind !== "goal") throw new NotFoundError("That tab does not exist");
  const slug = slugify(input.name) === tab.slug ? tab.slug : await freeSlug(db, userId, input.name, tab.id);
  const { rows } = await db.query<TabRow>(
    `UPDATE tabs SET slug = $3, name = $4, icon = $5, color = $6, rule = $7, nudge_time = $8::time, updated_at = now()
     WHERE id = $1 AND user_id = $2
     RETURNING ${TAB_COLUMNS}`,
    [tabId, userId, slug, input.name, input.icon, input.color, input.rule, nudgeParam(input.nudgeTime)],
  );
  return toTab(rows[0]);
}

/** Set (or clear, with null) the home journal's nudge time. */
export async function updateHomeNudge(db: Queryable, userId: string, nudgeTime: string | null): Promise<void> {
  if (nudgeTime !== null && parseTimeOfDay(nudgeTime) === null) {
    throw new ValidationError("Enter a time like 20:00");
  }
  await db.query(
    "UPDATE tabs SET nudge_time = $2::time, updated_at = now() WHERE user_id = $1 AND kind = 'home'",
    [userId, nudgeParam(nudgeTime)],
  );
}

/** Delete a goal tab with all its entries and photos. The home tab cannot be deleted. */
export async function deleteTab(db: Queryable, userId: string, tabId: string): Promise<void> {
  const tab = await getTabById(db, userId, tabId);
  if (!tab || tab.kind !== "goal") throw new NotFoundError("That tab does not exist");
  await db.query("DELETE FROM tabs WHERE id = $1 AND user_id = $2 AND kind = 'goal'", [tabId, userId]);
}
