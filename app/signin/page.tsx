import type { Metadata } from "next";
import { redirect, unstable_rethrow } from "next/navigation";
import { SIGN_UP_PATH } from "@/lib/auth/access";
import { getUserById, ownerExists } from "@/lib/server/auth/users";
import { getDb } from "@/lib/server/context";
import { getSessionUserId } from "@/lib/server/session";
import { AuthCard } from "../_components/AuthCard";
import { AuthForm } from "../_components/AuthForm";
import { signOutAction } from "../_lib/auth-actions";
import { setupMessage } from "../_lib/setup";

export const metadata: Metadata = { title: "Sign in · Commit" };

export default async function SignInPage() {
  let problem: string | null = null;
  let staleSession = false;
  try {
    const db = getDb();
    const userId = await getSessionUserId();
    if (userId) {
      if (await getUserById(db, userId)) redirect("/");
      staleSession = true;
    }
    // Before the owner exists there is no one to sign in: the first visit sets Commit up.
    if (!staleSession && !(await ownerExists(db))) redirect(SIGN_UP_PATH);
  } catch (error) {
    unstable_rethrow(error);
    problem = setupMessage(error);
  }

  return (
    <AuthCard title="Sign in" subtitle="Your goals and journal are private to you.">
      {problem ? (
        <p className="form-error" role="alert">
          {problem}
        </p>
      ) : null}
      {staleSession ? (
        <form action={signOutAction} className="stale">
          <p className="form-error">This browser is signed in to an account that no longer exists.</p>
          <button type="submit" className="button ghost block">
            Sign out
          </button>
        </form>
      ) : (
        <AuthForm mode="signin" />
      )}
    </AuthCard>
  );
}
