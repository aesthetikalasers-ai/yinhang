import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, ShieldCheck, FileText, AlertTriangle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { markAllNoticesRead } from "@/lib/notification/actions";
import { getSessionUser } from "@/lib/auth/user";
import {
  listNotices,
  ensureStarterNotices,
  localizeStarterNotice
} from "@/lib/notification/store";
import { getI18n, interpolate } from "@/lib/i18n";
import { clientFor } from "@/lib/i18n/client-copy";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.notifications") };
}

export default async function ClientNotificationsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const { locale, t } = await getI18n();
  // First visit seeds the welcome + fraud notice; afterwards the list is whatever
  // the bank has actually sent.
  await ensureStarterNotices(user.id, locale);
  const notices = (await listNotices(user.id)).map((notice) =>
    localizeStarterNotice(notice, locale)
  );
  const copy = clientFor(locale).notifications;
  const unread = notices.filter((notice) => !notice.readAt).length;

  const levelLabel = { info: copy.levelInfo, warning: copy.levelWarning, critical: copy.levelCritical } as const;
  const levelIcon = { info: Bell, warning: AlertTriangle, critical: ShieldCheck } as const;

  const notifications = notices.map((notice) => ({
    id: notice.id,
    title: notice.title,
    level: notice.level,
    category: levelLabel[notice.level],
    receivedOn: new Date(notice.createdAt).toLocaleDateString(
      locale === "zh" ? "zh-CN" : locale === "ja" ? "ja-JP" : locale === "es" ? "es-ES" : "en-GB",
      { day: "2-digit", month: "short", year: "numeric" }
    ),
    read: Boolean(notice.readAt)
  }));

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: t("nav.overview"), href: "/client" }, { label: copy.title }]} />
      <div className="page-heading">
        <div>
          <h1 className="page-title">{copy.title}</h1>
          <p className="page-subtitle">{copy.subtitle}</p>
        </div>
        {unread > 0 && (
          <span className="data-status">
            <span className="status-dot" />
            {interpolate(copy.unread, { count: unread })}
          </span>
        )}
      </div>

      <section className="panel list-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{copy.all}</h2>
            {notifications.length > 0 && (
              <p className="section-caption">{interpolate(copy.items, { count: notifications.length })}</p>
            )}
          </div>
          <Link className="text-link" href="/client/messages">{copy.supportLink}</Link>
        </div>
        {unread > 0 && (
          <form className="list-panel-actions" action={markAllNoticesRead}>
            <button className="module-filter" type="submit">{copy.markAllRead}</button>
          </form>
        )}
        {notifications.length === 0 ? (
          <div className="module-empty">
            <span className="empty-icon"><Bell size={18} aria-hidden="true" /></span>
            <p className="empty-title">{copy.emptyTitle}</p>
            <p className="empty-copy">{copy.emptyBody}</p>
          </div>
        ) : (
          <ul className="notification-list">
            {notifications.map((notice) => {
              const Icon = levelIcon[notice.level] ?? FileText;
              return (
                <li key={notice.id} className={notice.read ? "" : "unread"}>
                  <span className="notification-icon"><Icon size={15} /></span>
                  <div className="notification-body">
                    <strong>{notice.title}</strong>
                    <small>{notice.category} · {notice.receivedOn}</small>
                  </div>
                  {!notice.read && <span className="unread-dot" aria-label={copy.unread.replace("{count}", "1")} />}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
