import Link from "next/link";
import { formatDay } from "@/lib/dates";
import { entryKinds, formatTime, shortHash } from "@/lib/format";
import type { Entry } from "@/lib/server/entries";
import { deleteEntryAction } from "../_lib/actions";

/** Entries as a commit log: short hash, kinds, time, then the photo, description, and note. */
export function EntryFeed({
  entries,
  timeZone,
  today,
  empty,
}: {
  entries: Entry[];
  timeZone: string;
  today: string;
  empty: string;
}) {
  if (entries.length === 0) return <p className="empty">{empty}</p>;
  const days: { day: string; entries: Entry[] }[] = [];
  for (const entry of entries) {
    const last = days.at(-1);
    if (last && last.day === entry.day) last.entries.push(entry);
    else days.push({ day: entry.day, entries: [entry] });
  }
  return (
    <div className="feed">
      {days.map((group) => (
        <section key={group.day} className="feed-day">
          <h3 className="feed-date">
            {group.day === today ? "Today" : formatDay(group.day)}
            <span className="code muted"> {group.day}</span>
          </h3>
          <ol className="feed-list">
            {group.entries.map((entry) => (
              <li key={entry.id} className="entry">
                <div className="entry-meta">
                  <span className="hash">{shortHash(entry.id)}</span>
                  <span className="kinds">{entryKinds(entry).join(", ")}</span>
                  <time className="code muted" dateTime={entry.createdAt.toISOString()}>
                    {formatTime(entry.createdAt, timeZone)}
                  </time>
                  <details className="entry-delete">
                    <summary aria-label={`Revert entry ${shortHash(entry.id)}`}>revert</summary>
                    <form action={deleteEntryAction}>
                      <input type="hidden" name="entryId" value={entry.id} />
                      <button type="submit" className="button danger small">
                        Delete this entry
                      </button>
                    </form>
                  </details>
                </div>
                {entry.description ? <p className="entry-description">{entry.description}</p> : null}
                {entry.hasPhoto ? (
                  <a href={`/api/photos/${entry.id}`} target="_blank" rel="noreferrer" className="entry-photo">
                    {/* eslint-disable-next-line @next/next/no-img-element -- private photos are served by our own route */}
                    <img src={`/api/photos/${entry.id}`} alt={entry.description ?? "Entry photo"} loading="lazy" />
                  </a>
                ) : null}
                {entry.note ? <p className="entry-note">{entry.note}</p> : null}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

/** Paging for a log: "Load older" while more entries exist, and a way back to the newest. */
export function OlderLinks({
  path,
  anchor,
  paged,
  nextCursor,
}: {
  path: string;
  anchor: string;
  paged: boolean;
  nextCursor: string | null;
}) {
  if (!paged && !nextCursor) return null;
  return (
    <p className="feed-more">
      {paged ? (
        <Link href={`${path}#${anchor}`} className="button small ghost">
          Newest
        </Link>
      ) : null}
      {nextCursor ? (
        <Link href={`${path}?older=${encodeURIComponent(nextCursor)}#${anchor}`} className="button small ghost">
          Load older
        </Link>
      ) : null}
    </p>
  );
}
