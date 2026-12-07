"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity, AlertTriangle, Bell, Briefcase, ChevronDown, MessageSquare, TrendingUp,
  LayoutDashboard, Settings,
  Wallet, UserRound, ShieldCheck, Users, FileText
} from "lucide-react";
import { ToastProvider } from "@/components/ui/toast";
import { SignOutButton } from "@/components/sign-out-button";
import { BrandLockup } from "@/components/brand-logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { VerifyEmailBanner } from "@/components/auth/verify-banner";
import type { VerifyCopy } from "@/lib/i18n/verify-copy";
import { segmentLabel } from "@/lib/i18n/segment";
import { baseCurrency } from "@/lib/client-data";
import type { Locale, Messages, MessageKey } from "@/lib/i18n/messages/en";

export type ShellUser = {
  displayName: string;
  initials: string;
  clientNumber: string;
  segment: string;
  email: string;
  /** True until the address is proven by the emailed link. */
  emailUnverified: boolean;
  verifyCopy: VerifyCopy;
};

const clientLinks = [
  { href: "/client", key: "nav.overview", icon: LayoutDashboard },
  { href: "/client/profile", key: "nav.profile", icon: UserRound },
  { href: "/client/kyc", key: "nav.kyc", icon: ShieldCheck },
  { href: "/client/accounts", key: "nav.accounts", icon: Wallet },
  { href: "/client/portfolio", key: "nav.portfolio", icon: TrendingUp },
  { href: "/client/holdings", key: "nav.holdings", icon: Briefcase },
  { href: "/client/payees", key: "nav.payees", icon: Users },
  { href: "/client/statements", key: "nav.statements", icon: FileText },
  { href: "/client/transactions", key: "nav.transactions", icon: Activity },
  { href: "/client/messages", key: "nav.messages", icon: MessageSquare },
  { href: "/client/notifications", key: "nav.notifications", icon: Bell },
  { href: "/client/settings", key: "nav.settings", icon: Settings }
] as const;

const primaryHrefs = ["/client", "/client/accounts", "/client/portfolio", "/client/notifications"];

export function AppShellChrome({
  user,
  locale,
  messages,
  supportUnread = 0,
  restriction,
  children
}: {
  user: ShellUser;
  locale: Locale;
  messages: Messages;
  supportUnread?: number;
  /** Partial restriction: a short headline plus the operator's own wording. */
  restriction?: { text: string; reason: string; contact?: boolean } | null;
  children: ReactNode;
}) {
  const t = (key: MessageKey) => messages[key];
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
    <ToastProvider>
      <div className="shell">
        <a className="skip-link" href="#main-content">{t("action.skipToContent")}</a>
        <aside className="sidebar">
        <Link href="/client" className="brand" aria-label="Mizuho Bank">
          <BrandLockup caption={t("brand.privateWealth")} />
        </Link>
        <div className="nav-label">{t("nav.workspace")}</div>
        <nav className="nav-list" aria-label={t("nav.client")}>
          {clientLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== "/client" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.key}
                href={item.href}
                title={t(item.key)}
                aria-current={active ? "page" : undefined}
                className={active ? "nav-link active" : "nav-link"}
              >
                <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
                <span>{t(item.key)}</span>
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="sidebar-foot-row"><span>{t("header.clientNumber")}</span><strong>{user.clientNumber}</strong></div>
          <div className="sidebar-foot-row"><span>{t("header.baseCurrency")}</span><strong>{baseCurrency}</strong></div>
        </div>
      </aside>
      <div className="main-area">
        <nav className="mobile-primary-nav" aria-label={t("nav.primary")}>
          {primaryLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== "/client" && pathname.startsWith(item.href + "/"));
            return (
              <Link key={item.href} href={item.href} className={active ? "mobile-nav-link active" : "mobile-nav-link"} aria-current={active ? "page" : undefined}>
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{item.key === "nav.overview" ? t("nav.home") : t(item.key)}</span>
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
            <span className="mobile-more-icon">•••</span><span>{t("nav.more")}</span>
          </button>
        </nav>
        {moreOpen && <button type="button" className="mobile-more-backdrop" aria-label={t("action.closeMenu")} tabIndex={-1} onClick={closeMore} />}
        {moreOpen && (
          <div ref={moreMenuRef} id="mobile-more-menu" className="mobile-more-menu" role="dialog" aria-modal="true" aria-labelledby="mobile-more-heading">
            <div className="mobile-more-heading">
              <span id="mobile-more-heading">{t("nav.yourAccount")}</span>
              <button type="button" onClick={closeMore} aria-label={t("action.closeMenu")}>×</button>
            </div>
            <div className="mobile-more-grid">
              {secondaryLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link key={item.href} href={item.href} className={active ? "mobile-more-link active" : "mobile-more-link"} aria-current={active ? "page" : undefined} onClick={closeMore}>
                    <Icon size={18} aria-hidden="true" /><span>{t(item.key)}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
        <header className="topbar">
          <span className="topbar-title">{t("header.clientPortal")}</span>
          <div className="topbar-user">
            <span className="topbar-user-meta">
              <strong>{user.displayName}</strong>
              <small>{user.clientNumber} · {segmentLabel(user.segment, t)}</small>
            </span>
            <span className="avatar" aria-hidden="true">{user.initials}</span>
            <Link className="topbar-support" href="/client/messages" aria-label={t("nav.messages")} title={t("nav.messages")}>
              <MessageSquare size={16} aria-hidden="true" />
              {supportUnread > 0 && <span className="topbar-support-badge">{supportUnread > 9 ? "9+" : supportUnread}</span>}
            </Link>
            <LocaleSwitcher locale={locale} label={t("action.language")} variant="compact" />
            <SignOutButton label={t("action.signOut")} />
          </div>
        </header>
        <main id="main-content" className="content" tabIndex={-1}>
          {restriction && (
            <div className="restriction-strip">
              <details className="restriction-disclosure">
                <summary className="restriction-summary">
                  <AlertTriangle size={13} aria-hidden="true" />
                  <span className="restriction-text">{restriction.text}</span>
                  <ChevronDown size={13} className="restriction-chevron" aria-hidden="true" />
                </summary>
                <p className="restriction-detail">{restriction.reason}</p>
              </details>
              {/* Frozen funds leave the client unable to move money at all, so the
                  way out has to be a button, not a sentence. */}
              {restriction.contact && (
                <Link
                  className="restriction-cta"
                  href="/client/messages"
                  aria-label={t("support.contact")}
                  title={t("support.contact")}
                >
                  <MessageSquare size={13} aria-hidden="true" />
                  <span className="restriction-cta-label">{t("support.contact")}</span>
                </Link>
              )}
            </div>
          )}
          {user.emailUnverified && (
            <VerifyEmailBanner
              email={user.email}
              title={user.verifyCopy.title}
              body={user.verifyCopy.body}
              actionLabel={user.verifyCopy.resendSubmit}
              pendingLabel={user.verifyCopy.pending}
              sentLabel={user.verifyCopy.sent}
            />
          )}
          {children}
        </main>
      </div>
    </div>
    </ToastProvider>
  );
}
