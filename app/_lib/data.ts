import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SIGN_IN_PATH } from "@/lib/auth/access";
import { ensureHomeTab, getUserById, type User } from "@/lib/server/auth/users";
import { getDb } from "@/lib/server/context";
import { loadOverview, type Overview } from "@/lib/server/overview";
import { getSessionUserId } from "@/lib/server/session";

/**
 * Page-side session gate, deduplicated per request with React's cache so the
 * layout and the page share one lookup. Without a session it redirects to
 * sign-in. A session whose account no longer exists (for example after a
 * database reset) also goes to sign-in, which offers a sign-out button.
 */
export const requireUser = cache(async (): Promise<User> => {
  const userId = await getSessionUserId();
  if (!userId) redirect(SIGN_IN_PATH);
  const user = await getUserById(getDb(), userId);
  if (!user) redirect(SIGN_IN_PATH);
  return user;
});

/** Streaks, statuses, and notices for the signed-in owner, once per request. */
export const getOverview = cache(async (): Promise<{ user: User; overview: Overview }> => {
  const user = await requireUser();
  const db = getDb();
  let overview = await loadOverview(db, user);
  if (!overview.home) {
    // Every owner has a home tab; recreate it if it ever went missing.
    await ensureHomeTab(db, user.id);
    overview = await loadOverview(db, user);
  }
  return { user, overview };
});
