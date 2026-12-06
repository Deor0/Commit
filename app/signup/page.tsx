import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ownerExists } from "@/lib/server/auth/users";
import { getDb } from "@/lib/server/context";
import { getSessionUserId } from "@/lib/server/session";
import { AuthCard } from "../_components/AuthCard";
import { AuthForm } from "../_components/AuthForm";
import { setupMessage } from "../_lib/setup";

export const metadata: Metadata = { title: "Set up · Commit" };

export default async function SignUpPage() {
  let closed = false;
  let problem: string | null = null;
  try {
    closed = await ownerExists(getDb());
  } catch (error) {
    problem = setupMessage(error);
  }
  if (closed && (await getSessionUserId())) redirect("/");

  return (
    <AuthCard title="Create the owner account" subtitle="Commit has one owner. Sign-up closes once this account exists.">
      {problem ? (
        <p className="form-error" role="alert">
          {problem}
        </p>
      ) : closed ? (
        <p className="muted">
          This Commit already has an owner. <Link href="/signin">Sign in</Link>
        </p>
      ) : (
        <AuthForm mode="signup" />
      )}
    </AuthCard>
  );
}
