import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { NavLinks, type NavTab } from "../_components/NavLinks";
import { NoticeBanners } from "../_components/Notices";
import { getOverview } from "../_lib/data";
import { setupMessage } from "../_lib/setup";

/**
 * Signed-in shell: a branch sidebar on desktop that becomes a top bar with
 * scrolling tabs on phones, plus in-app banners for streaks at risk or broken.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  let data;
  try {
    data = await getOverview();
  } catch (error) {
    unstable_rethrow(error);
    return (
      <main className="auth-page">
        <div className="auth-card card">
          <p className="code status-lost">fatal: cannot load Commit</p>
          <p>{setupMessage(error)}</p>
        </div>
      </main>
    );
  }
  const { user, overview } = data;
  const summaries = overview.home ? [overview.home, ...overview.goals] : overview.goals;
  const tabs: NavTab[] = summaries.map((summary) => ({
    href: summary.tab.kind === "home" ? "/" : `/t/${summary.tab.slug}`,
    label: summary.tab.kind === "home" ? "home" : summary.tab.slug,
    icon: summary.tab.icon,
    color: summary.tab.color,
    streak: summary.stats.current,
    status: summary.status,
  }));

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href="/" className="wordmark">
          <span className="wordmark-mark" aria-hidden="true" />
          commit
        </Link>
        <NavLinks tabs={tabs} unread={overview.unread} />
        <p className="sidebar-foot code">
          <span aria-hidden="true">🔒</span> private · {user.timezone}
        </p>
      </aside>
      <div className="main">
        <NoticeBanners notices={overview.notices} />
        <main className="page">{children}</main>
      </div>
    </div>
  );
}
