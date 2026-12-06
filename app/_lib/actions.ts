"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { updateTimezone } from "@/lib/server/auth/users";
import { getDb } from "@/lib/server/context";
import { createEntry, deleteEntry } from "@/lib/server/entries";
import { AppError, NotFoundError, ValidationError } from "@/lib/server/errors";
import { markNoticesRead } from "@/lib/server/overview";
import { getSessionUserId, requireUserId } from "@/lib/server/session";
import { createTab, deleteTab, getTabById, parseTabInput, updateHomeNudge, updateTab } from "@/lib/server/tabs";

/**
 * Server Actions behind every form in the signed-in app. Each one checks the
 * session itself (the proxy is only a first line of defense) and scopes
 * every query to the signed-in owner.
 */

export interface ActionState {
  error?: string;
  /** The submitted text, echoed back on failure so the form can keep it. */
  values?: Record<string, string>;
  /** Bumped on success so the form can reset itself. */
  saved?: number;
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function echo(formData: FormData, keys: string[]): Record<string, string> {
  return Object.fromEntries(keys.map((key) => [key, text(formData, key)]));
}

function failure(error: unknown, values?: Record<string, string>): ActionState {
  if (error instanceof AppError) return { error: error.message, values };
  console.error(`Action failed: ${error instanceof Error ? error.message : "unknown error"}`);
  return { error: "Something went wrong. Try again.", values };
}

async function userIdOrSignIn(): Promise<string> {
  const userId = await getSessionUserId();
  if (!userId) redirect("/signin");
  return userId;
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function createEntryAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const userId = await requireUserId();
    const file = formData.get("photo");
    const photo = file instanceof Blob && file.size > 0 ? new Uint8Array(await file.arrayBuffer()) : null;
    await createEntry(getDb(), {
      userId,
      tabId: text(formData, "tabId"),
      description: text(formData, "description"),
      note: text(formData, "note"),
      photo,
    });
  } catch (error) {
    return failure(error, echo(formData, ["description", "note"]));
  }
  refresh();
  return { saved: Date.now() };
}

export async function deleteEntryAction(formData: FormData): Promise<void> {
  const userId = await userIdOrSignIn();
  try {
    await deleteEntry(getDb(), userId, text(formData, "entryId"));
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
  }
  refresh();
}

function tabForm(formData: FormData) {
  return {
    name: text(formData, "name"),
    icon: text(formData, "icon"),
    color: text(formData, "color"),
    rule: text(formData, "rule"),
    nudgeTime: formData.get("nudgeOn") ? text(formData, "nudgeTime") : "",
  };
}

export async function createTabAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  let slug: string;
  try {
    const userId = await requireUserId();
    slug = (await createTab(getDb(), userId, parseTabInput(tabForm(formData)))).slug;
  } catch (error) {
    return failure(error, echo(formData, ["rule", "nudgeTime"]));
  }
  refresh();
  redirect(`/t/${slug}`);
}

export async function updateTabAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  let slug: string;
  try {
    const userId = await requireUserId();
    const input = parseTabInput(tabForm(formData));
    slug = (await updateTab(getDb(), userId, text(formData, "tabId"), input)).slug;
  } catch (error) {
    return failure(error, echo(formData, ["rule", "nudgeTime"]));
  }
  refresh();
  redirect(`/t/${slug}`);
}

export async function deleteTabAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const userId = await requireUserId();
    const db = getDb();
    const tab = await getTabById(db, userId, text(formData, "tabId"));
    if (tab && text(formData, "confirm").trim() !== tab.slug) {
      throw new ValidationError(`Type ${tab.slug} to confirm`);
    }
    await deleteTab(db, userId, text(formData, "tabId"));
  } catch (error) {
    return failure(error);
  }
  refresh();
  redirect("/");
}

export async function markNoticesReadAction(formData: FormData): Promise<void> {
  const userId = await userIdOrSignIn();
  const keys = formData.getAll("key").filter((key): key is string => typeof key === "string");
  await markNoticesRead(getDb(), userId, keys);
  refresh();
}

export async function updateSettingsAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const userId = await requireUserId();
    const db = getDb();
    if (!(await updateTimezone(db, userId, text(formData, "timezone").trim()))) {
      throw new ValidationError("Pick a time zone from the list");
    }
    await updateHomeNudge(db, userId, formData.get("nudgeOn") ? text(formData, "nudgeTime") || null : null);
  } catch (error) {
    return failure(error, echo(formData, ["nudgeTime"]));
  }
  refresh();
  return { saved: Date.now() };
}
