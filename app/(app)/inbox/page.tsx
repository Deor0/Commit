import type { Metadata } from "next";
import { NoticeInbox } from "../../_components/Notices";
import { getOverview } from "../../_lib/data";

export const metadata: Metadata = { title: "Inbox · Commit" };

export default async function InboxPage() {
  const { overview } = await getOverview();
  return (
    <>
      <header className="page-head">
        <p className="prompt code">~ $ git status --notices</p>
        <h1>Inbox</h1>
        <p className="muted">
          Streaks at risk (past their nudge time with nothing logged) and streaks that broke. Notifications only appear
          here in Commit.
        </p>
      </header>
      <NoticeInbox notices={overview.notices} />
    </>
  );
}
