import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { getSessionUser } from "@/lib/auth/user";
import { listNotices } from "@/lib/notification/store";
import { redirect } from "next/navigation";
import { Bell, ShieldCheck, FileText, TrendingUp, AlertTriangle } from "lucide-react";

const categoryIcon = {
  Statement: FileText,
  Valuation: TrendingUp,
  Security: ShieldCheck,
  Service: Bell,
  Warning: AlertTriangle
} as const;

const LEVEL_LABEL = { info: "Service", warning: "Warning", critical: "Security" } as const;

export default async function ClientNotificationsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const notices = await listNotices(user.id);
  const unread = notices.filter((n) => !n.readAt).length;

  const notifications = notices.map((notice) => ({
    id: notice.id,
    title: notice.title,
    category: LEVEL_LABEL[notice.level],
    receivedOn: new Date(notice.createdAt).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }),
    read: Boolean(notice.readAt)
  }));

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: "Client portal", href: "/client" }, { label: "Notifications" }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">Client portal · Notifications</div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-subtitle">Statement, valuation, security and service updates for your relationship.</p>
        </div>
        <span className="data-status"><span className="status-dot" /> {unread} unread</span>
      </div>

      <section className="panel list-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">All notifications</h2>
            <p className="section-caption">{notifications.length} items · most recent first</p>
          </div>
          <span className="panel-note">{unread} unread</span>
        </div>
        <ul className="notification-list">
          {notifications.map((n) => {
            const Icon = categoryIcon[n.category as keyof typeof categoryIcon] ?? Bell;
            return (
              <li key={n.id} className={n.read ? "" : "unread"}>
                <span className="notification-icon"><Icon size={15} /></span>
                <div className="notification-body">
                  <strong>{n.title}</strong>
                  <small>{n.category} · {n.receivedOn}</small>
                </div>
                {!n.read && <span className="unread-dot" aria-label="Unread" />}
              </li>
            );
          })}
        </ul>
      </section>
    </AppShell>
  );
}
