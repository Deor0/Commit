import Link from "next/link";
import { formatDay, formatDuration } from "@/lib/dates";
import type { Notice } from "@/lib/notices";
import { markNoticesReadAction } from "../_lib/actions";

function tabHref(notice: Notice): string {
  return notice.tab.kind === "home" ? "/" : `/t/${notice.tab.slug}`;
}

function branch(notice: Notice): string {
  return notice.tab.kind === "home" ? "home" : notice.tab.slug;
}

/** One notice, in git words. */
export function NoticeText({ notice }: { notice: Notice }) {
  if (notice.kind === "at_risk") {
    return (
      <>
        <span className="code notice-tag">warning:</span> <strong className="code">{branch(notice)}</strong> streak at
        risk · {notice.streak}d on the line, {formatDuration(notice.minutesLeft)} left today
      </>
    );
  }
  return (
    <>
      <span className="code notice-tag">fatal:</span> streak broken on <strong className="code">{branch(notice)}</strong>{" "}
      · {notice.brokenRun}d → 0d · last commit {formatDay(notice.lastDay)} · best {notice.best}d kept
    </>
  );
}

function ReadButton({ keys, label }: { keys: string[]; label: string }) {
  return (
    <form action={markNoticesReadAction}>
      {keys.map((key) => (
        <input key={key} type="hidden" name="key" value={key} />
      ))}
      <button type="submit" className="link-button">
        {label}
      </button>
    </form>
  );
}

/** In-app banners for unread notices: at-risk streaks first, then broken ones. */
export function NoticeBanners({ notices }: { notices: Notice[] }) {
  const unread = notices.filter((notice) => !notice.read);
  if (unread.length === 0) return null;
  const shown = unread.slice(0, 2);
  const more = unread.length - shown.length;
  return (
    <div className="banners" role="status">
      {shown.map((notice) => (
        <div key={notice.key} className={`banner banner-${notice.kind}`}>
          <p>
            <NoticeText notice={notice} />
          </p>
          <div className="banner-actions">
            <Link href={tabHref(notice)} className="button small primary-outline">
              {notice.kind === "at_risk" ? "Commit now" : "Start again"}
            </Link>
            <ReadButton keys={[notice.key]} label="dismiss" />
          </div>
        </div>
      ))}
      {more > 0 ? (
        <p className="banner-more">
          <Link href="/inbox">+{more} more in your inbox</Link>
        </p>
      ) : null}
    </div>
  );
}

/** The inbox: every current notice, unread first. */
export function NoticeInbox({ notices }: { notices: Notice[] }) {
  if (notices.length === 0) {
    return (
      <p className="empty">
        <span className="code">nothing to commit, working tree clean.</span> No streaks at risk or broken.
      </p>
    );
  }
  const unreadKeys = notices.filter((notice) => !notice.read).map((notice) => notice.key);
  const ordered = [...notices].sort((a, b) => Number(a.read) - Number(b.read));
  return (
    <div className="inbox">
      {unreadKeys.length > 1 ? (
        <div className="inbox-actions">
          <ReadButton keys={unreadKeys} label="mark all read" />
        </div>
      ) : null}
      <ul className="inbox-list">
        {ordered.map((notice) => (
          <li key={notice.key} className={`inbox-item inbox-${notice.kind}${notice.read ? " is-read" : ""}`}>
            <p>
              <NoticeText notice={notice} />
            </p>
            <div className="banner-actions">
              <Link href={tabHref(notice)} className="link-button">
                open
              </Link>
              {notice.read ? <span className="muted code">read</span> : <ReadButton keys={[notice.key]} label="mark read" />}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
