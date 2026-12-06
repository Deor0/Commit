"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { TodayStatus } from "@/lib/streak";

export interface NavTab {
  href: string;
  label: string;
  icon: string;
  color: string;
  streak: number;
  status: TodayStatus;
}

/** Branch list (the home journal, then each goal tab with its streak and today's state), plus inbox and settings. */
export function NavLinks({ tabs, unread }: { tabs: NavTab[]; unread: number }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <>
      <nav className="nav nav-tabs" aria-label="Tabs">
        <ul>
          {tabs.map((tab) => (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className={`nav-tab${isActive(tab.href) ? " is-active" : ""}`}
                aria-current={isActive(tab.href) ? "page" : undefined}
                style={{ "--tab": tab.color } as React.CSSProperties}
              >
                <span className={`dot dot-${tab.status}`} aria-hidden="true" />
                <span className="nav-icon" aria-hidden="true">
                  {tab.icon}
                </span>
                <span className="nav-label">{tab.label}</span>
                <span className="nav-streak code">{tab.streak}d</span>
              </Link>
            </li>
          ))}
          <li>
            <Link href="/tabs/new" className={`nav-tab nav-add${isActive("/tabs/new") ? " is-active" : ""}`}>
              <span aria-hidden="true">+</span> <span className="nav-label">new tab</span>
            </Link>
          </li>
        </ul>
      </nav>
      <nav className="nav nav-system" aria-label="App">
        <ul>
          <li>
            <Link href="/inbox" className={`nav-tab${isActive("/inbox") ? " is-active" : ""}`}>
              <span aria-hidden="true">✉</span> <span className="nav-label">inbox</span>
              {unread > 0 ? <span className="badge">{unread}</span> : null}
            </Link>
          </li>
          <li>
            <Link href="/settings" className={`nav-tab${isActive("/settings") ? " is-active" : ""}`}>
              <span aria-hidden="true">⚙</span> <span className="nav-label">settings</span>
            </Link>
          </li>
        </ul>
      </nav>
    </>
  );
}
