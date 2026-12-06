import type { Metadata } from "next";
import Link from "next/link";
import { formatDay } from "@/lib/dates";
import { plural } from "@/lib/format";
import { getDb } from "@/lib/server/context";
import { listEntries, listEntryPage } from "@/lib/server/entries";
import { Composer } from "../_components/Composer";
import { EntryFeed, OlderLinks } from "../_components/EntryFeed";
import { GoalCard } from "../_components/GoalCard";
import { Ring } from "../_components/Ring";
import { StatusLine } from "../_components/StatusLine";
import { commitHint } from "../_lib/copy";
import { getOverview } from "../_lib/data";

export const metadata: Metadata = { title: "Home · Commit" };

/** Home: today's journal note (which keeps the home streak) and every goal tab's ring. */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ older?: string | string[] }> }) {
  const { older } = await searchParams;
  const olderThan = typeof older === "string" ? older : undefined;
  const { user, overview } = await getOverview();
  const home = overview.home!;
  const db = getDb();
  const [todayEntries, earlier] = await Promise.all([
    listEntries(db, user.id, home.tab.id, { onDay: overview.today }),
    listEntryPage(db, user.id, home.tab.id, { beforeDay: overview.today, olderThan, limit: 20 }),
  ]);

  return (
    <>
      <header className="page-head">
        <p className="prompt code">~/home $ git status</p>
        <h1>{formatDay(overview.today)}</h1>
        <p className="chips">
          <span className="chip">
            <span aria-hidden="true">🔒</span> Private
          </span>
          <span className="chip code">{plural(overview.goals.length, "tab")}</span>
        </p>
      </header>

      <section className="home-hero">
        <div className="home-ring card">
          <Ring
            value={home.stats.current}
            status={home.status}
            color={home.tab.color}
            size={148}
            stroke={11}
            caption="day streak"
            label={`Home journal: ${home.stats.current} day streak`}
          />
          <div className="home-ring-text">
            <p className="eyebrow">Journal streak</p>
            <StatusLine
              status={home.status}
              stats={home.stats}
              nowMinutes={overview.nowMinutes}
              nudgeMinutes={home.tab.nudgeMinutes}
            />
            <dl className="stats-row">
              <div>
                <dt>best</dt>
                <dd className="code">{home.stats.best}d</dd>
              </div>
              <div>
                <dt>notes</dt>
                <dd className="code">{home.entries}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="journal">
          <h2 className="section-title">
            Today&rsquo;s note <span className="code muted">{overview.today}</span>
          </h2>
          {todayEntries.length > 0 ? (
            <EntryFeed entries={todayEntries} timeZone={user.timezone} today={overview.today} empty="" />
          ) : null}
          <Composer tabId={home.tab.id} mode="home" hint={commitHint(home)} />
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">
            Tabs <span className="code muted">git branch</span>
          </h2>
          <Link href="/tabs/new" className="button small ghost">
            + New tab
          </Link>
        </div>
        {overview.goals.length === 0 ? (
          <Link href="/tabs/new" className="empty-card card">
            <span className="code">$ git checkout -b your-first-goal</span>
            <span>Add a tab for anything you want to keep doing every day: a run, reading, an instrument, a language.</span>
          </Link>
        ) : (
          <div className="goal-grid">
            {overview.goals.map((summary) => (
              <GoalCard key={summary.tab.id} summary={summary} nowMinutes={overview.nowMinutes} />
            ))}
          </div>
        )}
      </section>

      <section className="section" id="journal">
        <h2 className="section-title">
          Journal <span className="code muted">git log home</span>
        </h2>
        <EntryFeed
          entries={earlier.entries}
          timeZone={user.timezone}
          today={overview.today}
          empty="Earlier notes show up here."
        />
        <OlderLinks path="/" anchor="journal" paged={olderThan !== undefined} nextCursor={earlier.nextCursor} />
      </section>
    </>
  );
}
