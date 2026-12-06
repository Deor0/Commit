import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { formatClock, localDay } from "@/lib/dates";
import { getDb } from "@/lib/server/context";
import { listEntryPage } from "@/lib/server/entries";
import { Composer } from "../../../_components/Composer";
import { EntryFeed, OlderLinks } from "../../../_components/EntryFeed";
import { Ring } from "../../../_components/Ring";
import { SquaresGrid } from "../../../_components/SquaresGrid";
import { StatusLine } from "../../../_components/StatusLine";
import { commitHint } from "../../../_lib/copy";
import { getOverview } from "../../../_lib/data";

export const metadata: Metadata = { title: "Tab · Commit" };

/** A goal tab: streak ring hero, the commit composer, the squares-grid history, and the entries log. */
export default async function GoalTabPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ older?: string | string[] }>;
}) {
  const { slug } = await params;
  const { older } = await searchParams;
  const olderThan = typeof older === "string" ? older : undefined;
  if (slug === "home") redirect("/");
  const { user, overview } = await getOverview();
  const summary = overview.goals.find((goal) => goal.tab.slug === slug);
  if (!summary) notFound();
  const { tab, stats, status } = summary;
  const page = await listEntryPage(getDb(), user.id, tab.id, { olderThan, limit: 60 });

  const firstEntryDay = [...summary.dayCounts.keys()].sort()[0] ?? null;
  const createdDay = localDay(user.timezone, tab.createdAt);
  const startDay = firstEntryDay && firstEntryDay < createdDay ? firstEntryDay : createdDay;

  return (
    <div style={{ "--tab": tab.color } as React.CSSProperties}>
      <header className="page-head">
        <p className="prompt code">~/{tab.slug} $ git log --stat</p>
        <div className="tab-hero card">
          <Ring
            value={stats.current}
            status={status}
            color={tab.color}
            size={136}
            stroke={11}
            caption="day streak"
            label={`${tab.name}: ${stats.current} day streak`}
          />
          <div className="tab-hero-text">
            <h1>
              <span aria-hidden="true">{tab.icon}</span> {tab.name}
            </h1>
            <p className="branch code">⎇ {tab.slug}</p>
            <StatusLine status={status} stats={stats} nowMinutes={overview.nowMinutes} nudgeMinutes={tab.nudgeMinutes} />
            {tab.rule ? (
              <p className="rule">
                <span className="code muted">counts:</span> {tab.rule}
              </p>
            ) : null}
            <dl className="stats-row">
              <div>
                <dt>current</dt>
                <dd className="code">{stats.current}d</dd>
              </div>
              <div>
                <dt>best</dt>
                <dd className="code">{stats.best}d</dd>
              </div>
              <div>
                <dt>entries</dt>
                <dd className="code">{summary.entries}</dd>
              </div>
            </dl>
            <p className="chips">
              <span className="chip">
                <span aria-hidden="true">🔒</span> Private
              </span>
              <span className="chip code">{tab.nudgeMinutes !== null ? `nudge ${formatClock(tab.nudgeMinutes)}` : "no nudge"}</span>
              <Link href={`/t/${tab.slug}/settings`} className="chip chip-link">
                Edit tab
              </Link>
            </p>
          </div>
        </div>
      </header>

      {status === "lost" ? (
        <div className="fatal card" role="status">
          <p className="code">fatal: streak broken · {stats.brokenRun}d → 0d</p>
          <p className="muted">
            A day went by with no entry, so the streak reset. Your best of {stats.best}d is kept. Commit today to start
            again.
          </p>
        </div>
      ) : null}

      <section className="section">
        <Composer tabId={tab.id} mode="goal" hint={commitHint(summary)} />
      </section>

      <section className="section">
        <h2 className="section-title">
          History <span className="code muted">26 weeks</span>
        </h2>
        <SquaresGrid counts={summary.dayCounts} today={overview.today} startDay={startDay} color={tab.color} />
      </section>

      <section className="section" id="entries">
        <h2 className="section-title">
          Entries <span className="code muted">git log {tab.slug}</span>
        </h2>
        <EntryFeed
          entries={page.entries}
          timeZone={user.timezone}
          today={overview.today}
          empty="No commits yet. Add a photo, a description, or a note above."
        />
        <OlderLinks path={`/t/${tab.slug}`} anchor="entries" paged={olderThan !== undefined} nextCursor={page.nextCursor} />
      </section>
    </div>
  );
}
