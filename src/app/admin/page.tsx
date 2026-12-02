import Link from "next/link";
import { redirect } from "next/navigation";
import { getOperator } from "@/lib/operator/current";
import { freezeClient, operatorSignOut, sendNotice, unfreezeClient } from "@/lib/operator/actions";
import { listUsers } from "@/lib/auth/store";

export const metadata = {
  title: "Operator console · 瑞穗银行",
  robots: { index: false, follow: false }
};

const ERROR_MESSAGES: Record<string, string> = {
  reason: "A reason is required — it is shown to the client, so it must be meaningful.",
  client: "That client could not be found.",
  notice: "A notice needs both a title and a message."
};

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

export default async function AdminPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; ok?: string; n?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const { error, ok, n } = await searchParams;
  const users = [...(await listUsers())].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const frozenCount = users.filter((user) => user.status === "frozen").length;

  return (
    <main className="admin-shell">
      <header className="admin-bar">
        <div className="admin-auth-brand">
          <span className="brand-mark">瑞</span>
          <span>
            <span className="brand-name block">瑞穗银行</span>
            <span className="brand-caption block">Operator console</span>
          </span>
        </div>
        <div className="admin-bar-right">
          <span className="admin-operator">
            <strong>{operator.displayName}</strong>
            <small>{operator.email}</small>
          </span>
          <form action={operatorSignOut}>
            <button className="sign-out" type="submit">Sign out</button>
          </form>
        </div>
      </header>

      {error && ERROR_MESSAGES[error] && (
        <p className="admin-alert" role="alert">{ERROR_MESSAGES[error]}</p>
      )}

      {ok === "notice" && (
        <p className="admin-success" role="status">
          Notice delivered to {n ?? "0"} client{n === "1" ? "" : "s"}.
        </p>
      )}

      <div className="admin-summary">
        <article className="panel kpi-card">
          <span className="kpi-label">Clients</span>
          <strong className="kpi-value">{users.length}</strong>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Frozen</span>
          <strong className="kpi-value">{frozenCount}</strong>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Active</span>
          <strong className="kpi-value">{users.length - frozenCount}</strong>
        </article>
      </div>

      <section className="panel admin-notice-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Notify all clients</h2>
            <p className="section-caption">
              Shown as a dialog the next time each client opens the portal
            </p>
          </div>
        </div>
        <form className="admin-notice-form" action={sendNotice}>
          <input type="hidden" name="audience" value="all" />
          <label className="ledger-field">
            <span>Title</span>
            <input name="title" type="text" maxLength={160} required placeholder="Scheduled maintenance" />
          </label>
          <label className="ledger-field">
            <span>Severity</span>
            <select name="level" defaultValue="info">
              <option value="info">Information</option>
              <option value="warning">Warning</option>
              <option value="critical">Critical</option>
            </select>
          </label>
          <label className="ledger-field admin-notice-body">
            <span>Message</span>
            <textarea
              name="body"
              rows={3}
              maxLength={2000}
              required
              placeholder="What changed, and what the client needs to do."
            />
          </label>
          <button className="primary-action" type="submit">Send to everyone</button>
        </form>
      </section>

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Client accounts</h2>
            <p className="section-caption">Freezing blocks the workspace on the client&apos;s next request</p>
          </div>
          <span className="panel-note">{users.length} records</span>
        </div>

        {users.length === 0 ? (
          <div className="module-empty">
            <p className="empty-title">No client accounts yet</p>
            <p className="empty-copy">Accounts appear here as soon as someone registers in the client portal.</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Client number</th>
                  <th>Opened</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const frozen = user.status === "frozen";
                  return (
                    <tr key={user.id} className="data-row">
                      <td>
                        <span className="cell-primary">{user.displayName}</span>
                        <span className="cell-muted">{user.email}</span>
                      </td>
                      <td>{user.clientNumber}</td>
                      <td>{shortDate(user.createdAt)}</td>
                      <td>
                        <span className={`status-badge ${frozen ? "status-pending" : "status-active"}`}>
                          {frozen ? "Frozen" : "Active"}
                        </span>
                        {frozen && user.frozenReason && (
                          <span className="cell-muted">{user.frozenReason}</span>
                        )}
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          <Link className="row-action" href={`/admin/clients/${user.id}`}>Manage</Link>
                          {frozen ? (
                            <form action={unfreezeClient}>
                              <input type="hidden" name="userId" value={user.id} />
                              <button className="row-action" type="submit">Unfreeze</button>
                            </form>
                          ) : (
                            <form className="admin-freeze" action={freezeClient}>
                              <input type="hidden" name="userId" value={user.id} />
                              <input
                                name="reason"
                                type="text"
                                placeholder="Reason shown to the client"
                                maxLength={200}
                                required
                                aria-label={`Freeze reason for ${user.displayName}`}
                              />
                              <button className="row-action" type="submit">Freeze</button>
                            </form>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}