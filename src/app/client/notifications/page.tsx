import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { getClientDataset } from "@/lib/client-dataset";
import { Bell, ShieldCheck, FileText, TrendingUp } from "lucide-react";

const categoryIcon = {
  Statement: FileText,
  Valuation: TrendingUp,
  Security: ShieldCheck,
  Service: Bell
} as const;

export default async function ClientNotificationsPage() {
  const { notifications } = await getClientDataset();
  const unread = notifications.filter((n) => !n.read).length;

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
