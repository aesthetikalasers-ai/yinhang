"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity, Bell, Briefcase, TrendingUp, FileText,
  Folder, LayoutDashboard, MessageSquare, Settings,
  Wallet, UserRound
} from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";

export type ShellUser = {
  displayName: string;
  initials: string;
  clientNumber: string;
  segment: string;
};

const clientLinks = [
  { href: "/client", label: "Overview", icon: LayoutDashboard },
  { href: "/client/profile", label: "Profile", icon: UserRound },
  { href: "/client/accounts", label: "Accounts", icon: Wallet },
  { href: "/client/portfolio", label: "Portfolio", icon: TrendingUp },
  { href: "/client/holdings", label: "Holdings", icon: Briefcase },
  { href: "/client/transactions", label: "Transactions", icon: Activity },
  { href: "/client/documents", label: "Documents", icon: Folder },
  { href: "/client/statements", label: "Statements", icon: FileText },
  { href: "/client/notifications", label: "Notifications", icon: Bell },
  { href: "/client/messages", label: "Messages", icon: MessageSquare },
  { href: "/client/settings", label: "Settings", icon: Settings }
];

const primaryHrefs = ["/client", "/client/accounts", "/client/portfolio", "/client/documents"];

export function AppShellChrome({ user, children }: { user: ShellUser; children: ReactNode }) {
  const pathname = usePathname();
  const primaryLinks = clientLinks.filter((item) => primaryHrefs.includes(item.href));
  const secondaryLinks = clientLinks.filter((item) => !primaryHrefs.includes(item.href));
  const [moreOpen, setMoreOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const closeMore = () => {
    setMoreOpen(false);
    moreButtonRef.current?.focus();
  };

  useEffect(() => {
    if (!moreOpen) return;
    moreMenuRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMore();
        return;
      }
      if (event.key !== "Tab") return;
      const menu = moreMenuRef.current;
      if (!menu) return;
      const focusable = Array.from(
        menu.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (!menu.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [moreOpen]);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  const isSecondaryActive = secondaryLinks.some(
    (item) => pathname === item.href || pathname.startsWith(item.href + "/")
  );

  return (
    <div className="shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <aside className="sidebar">
        <Link href="/client" className="brand" aria-label="瑞穗银行 home">
          <span className="brand-mark">瑞</span>
          <span>
            <span className="brand-name block">瑞穗银行</span>
            <span className="brand-caption block">Mizuho Bank · Wealth</span>
          </span>
        </Link>
        <div className="nav-label">Client workspace</div>
        <nav className="nav-list" aria-label="Client navigation">
          {clientLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== "/client" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.label}
                href={item.href}
                title={item.label}
                aria-current={active ? "page" : undefined}
                className={active ? "nav-link active" : "nav-link"}
              >
                <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="sidebar-foot-row"><span>Client number</span><strong>{user.clientNumber}</strong></div>
          <div className="sidebar-foot-row"><span>Base currency</span><strong>USD</strong></div>
        </div>
      </aside>
      <div className="main-area">
        <nav className="mobile-primary-nav" aria-label="Primary client navigation">
          {primaryLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== "/client" && pathname.startsWith(item.href + "/"));
            return (
              <Link key={item.href} href={item.href} className={active ? "mobile-nav-link active" : "mobile-nav-link"} aria-current={active ? "page" : undefined}>
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{item.label === "Overview" ? "Home" : item.label}</span>
              </Link>
            );
          })}
          <button
            ref={moreButtonRef}
            type="button"
            className={moreOpen || isSecondaryActive ? "mobile-nav-link active" : "mobile-nav-link"}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            aria-controls="mobile-more-menu"
            onClick={() => setMoreOpen((open) => !open)}
          >
            <span className="mobile-more-icon">•••</span><span>More</span>
          </button>
        </nav>
        {moreOpen && <button type="button" className="mobile-more-backdrop" aria-label="Close navigation menu" tabIndex={-1} onClick={closeMore} />}
        {moreOpen && (
          <div ref={moreMenuRef} id="mobile-more-menu" className="mobile-more-menu" role="dialog" aria-modal="true" aria-labelledby="mobile-more-heading">
            <div className="mobile-more-heading">
              <span id="mobile-more-heading">Your account</span>
              <button type="button" onClick={closeMore} aria-label="Close menu">×</button>
            </div>
            <div className="mobile-more-grid">
              {secondaryLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link key={item.href} href={item.href} className={active ? "mobile-more-link active" : "mobile-more-link"} aria-current={active ? "page" : undefined} onClick={closeMore}>
                    <Icon size={18} aria-hidden="true" /><span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
        <header className="topbar">
          <span className="topbar-title">Client portal</span>
          <div className="topbar-user">
            <span className="topbar-user-meta">
              <strong>{user.displayName}</strong>
              <small>{user.clientNumber} · {user.segment}</small>
            </span>
            <span className="avatar" aria-hidden="true">{user.initials}</span>
            <SignOutButton />
          </div>
        </header>
        <main id="main-content" className="content" tabIndex={-1}>{children}</main>
      </div>
    </div>
  );
}
