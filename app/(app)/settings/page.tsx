import type { Metadata } from "next";
import { formatTimeOfDay } from "@/lib/dates";
import { SettingsForm } from "../../_components/SettingsForm";
import { signOutAction } from "../../_lib/auth-actions";
import { getOverview } from "../../_lib/data";

export const metadata: Metadata = { title: "Settings · Commit" };

function timeZones(current: string): string[] {
  const zones = new Set(Intl.supportedValuesOf("timeZone"));
  zones.add("UTC");
  zones.add(current);
  return [...zones].sort();
}

export default async function SettingsPage() {
  const { user, overview } = await getOverview();
  const homeNudge = overview.home?.tab.nudgeMinutes ?? null;
  return (
    <>
      <header className="page-head">
        <p className="prompt code">~ $ git config --global</p>
        <h1>Settings</h1>
      </header>
      <SettingsForm
        timezone={user.timezone}
        timezones={timeZones(user.timezone)}
        homeNudge={homeNudge === null ? "" : formatTimeOfDay(homeNudge)}
      />
      <section className="section card account">
        <h2 className="section-title">Account</h2>
        <p>
          Signed in as <span className="code">{user.email}</span>
        </p>
        <p className="muted">
          <span aria-hidden="true">🔒</span> Commit is private: one owner, no sharing, no GitHub connection, and
          notifications stay inside the app.
        </p>
        <form action={signOutAction}>
          <button type="submit" className="button ghost">
            Sign out
          </button>
        </form>
      </section>
    </>
  );
}
