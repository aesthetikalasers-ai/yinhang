import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { findUserById } from "@/lib/auth/store";
import { getLedger } from "@/lib/ledger/store";
import { listNotices } from "@/lib/notification/store";
import { getOperator } from "@/lib/operator/current";
import {
  adjustClientBalance,
  freezeClient,
  operatorSignOut,
  sendNotice,
  unfreezeClient,
  updateClientProfile
} from "@/lib/operator/actions";
import { formatMoney } from "@/lib/format";
import { BrandLockup } from "@/components/brand-logo";

export const metadata = {
  title: "Client record · 瑞穗银行",
  robots: { index: false, follow: false }
};

const KYC_LABELS: Record<string, string> = {
  not_started: "Not started",
  pending: "Pending review",
  verified: "Verified",
  rejected: "Rejected"
};

const OK_MESSAGES: Record<string, string> = {
  profile: "Client record updated.",
  balance: "Entry booked. The client sees it on their next request.",
  notice: "Notice sent to this client."
};

const ERROR_MESSAGES: Record<string, string> = {
  name: "A display name is required.",
  email: "That email address is already used by another client.",
  profile: "The record could not be saved.",
  account: "Choose one of the client's accounts.",
  amount: "Enter an amount greater than zero.",
  funds: "The debit is larger than the available balance.",
  balance: "The entry could not be booked.",
  notice: "A notice needs both a title and a message."
};

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

export default async function AdminClientPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const { id } = await params;
  const user = await findUserById(id);
  if (!user) notFound();

  const { ok, error } = await searchParams;
  const ledger = await getLedger(user.id);
  const notices = await listNotices(user.id);
  const unread = notices.filter((notice) => !notice.readAt).length;
  const frozen = user.status === "frozen";
  // An account with no entries has never been funded: this is the moment the
  // operator decides what the client sees when they first sign in.
  const unfunded = ledger.accounts.length > 0 && ledger.transactions.length === 0;

  return (
    <main className="admin-shell">
      <header className="admin-bar">
        <div className="admin-auth-brand">
          <BrandLockup caption="Operator console" height={38} />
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

      <Link className="admin-back" href="/admin">
        <ArrowLeft size={14} aria-hidden="true" /> All clients
      </Link>

      <div className="admin-client-head">
        <div>
          <div className="eyebrow">Client record · {user.clientNumber}</div>
          <h1 className="page-title">{user.displayName}</h1>
          <p className="page-subtitle">
            {user.email} · opened {shortDate(user.createdAt)} ·{" "}
            {user.lastLoginAt ? `last sign-in ${shortDate(user.lastLoginAt)}` : "never signed in"}
          </p>
        </div>
        <div className="admin-client-badges">
          <span className={`status-badge ${frozen ? "status-pending" : "status-active"}`}>
            {frozen ? "Frozen" : "Active"}
          </span>
          <span className="status-badge status-inactive">
            KYC {KYC_LABELS[user.kycStatus] ?? user.kycStatus}
          </span>
        </div>
      </div>

      {ok && OK_MESSAGES[ok] && <p className="admin-success" role="status">{OK_MESSAGES[ok]}</p>}
      {error && ERROR_MESSAGES[error] && <p className="admin-alert" role="alert">{ERROR_MESSAGES[error]}</p>}

      <div className="admin-client-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Client details</h2>
              <p className="section-caption">Shown to the client in their profile and header</p>
            </div>
          </div>
          <form className="admin-client-form" action={updateClientProfile}>
            <input type="hidden" name="userId" value={user.id} />
            <div className="admin-form-row">
              <label className="ledger-field">
                <span>Full name</span>
                <input name="displayName" type="text" defaultValue={user.displayName} maxLength={160} required />
              </label>
              <label className="ledger-field">
                <span>Email address</span>
                <input name="email" type="email" defaultValue={user.email} maxLength={320} required />
              </label>
            </div>
            <div className="admin-form-row">
              <label className="ledger-field">
                <span>Mobile</span>
                <input name="mobile" type="tel" defaultValue={user.mobile ?? ""} maxLength={40} placeholder="+65 9123 4567" />
              </label>
              <label className="ledger-field">
                <span>Date of birth</span>
                <input name="dateOfBirth" type="text" defaultValue={user.dateOfBirth ?? ""} maxLength={20} placeholder="1984-06-12" />
              </label>
            </div>
            <div className="admin-form-row">
              <label className="ledger-field">
                <span>Nationality</span>
                <input name="nationality" type="text" defaultValue={user.nationality ?? ""} maxLength={80} />
              </label>
              <label className="ledger-field">
                <span>Country of residence</span>
                <input name="countryOfResidence" type="text" defaultValue={user.countryOfResidence ?? ""} maxLength={80} />
              </label>
            </div>
            <div className="admin-form-row">
              <label className="ledger-field">
                <span>Relationship manager</span>
                <input name="advisor" type="text" defaultValue={user.advisor ?? ""} maxLength={160} placeholder="Unassigned" />
              </label>
              <label className="ledger-field">
                <span>Risk profile</span>
                <input name="riskProfile" type="text" defaultValue={user.riskProfile ?? ""} maxLength={60} placeholder="Balanced · 4 of 7" />
              </label>
            </div>
            <div className="admin-form-row">
              <label className="ledger-field">
                <span>Preferred language</span>
                <select name="preferredLanguage" defaultValue={user.preferredLanguage}>
                  <option value="English">English</option>
                  <option value="中文（简体）">中文（简体）</option>
                </select>
              </label>
              <label className="ledger-field">
                <span>KYC status</span>
                <select name="kycStatus" defaultValue={user.kycStatus}>
                  <option value="not_started">Not started</option>
                  <option value="pending">Pending review</option>
                  <option value="verified">Verified</option>
                  <option value="rejected">Rejected</option>
                </select>
              </label>
            </div>
            <button className="primary-action" type="submit">Save client details</button>
          </form>
        </section>

        <div className="admin-side-stack">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">{unfunded ? "Fund this account" : "Deposits & withdrawals"}</h2>
                <p className="section-caption">
                  {unfunded
                    ? "The account is open but empty. The first deposit is what the client sees when they sign in."
                    : "Credited as a cash deposit, debited as a cash withdrawal"}
                </p>
              </div>
            </div>
            {ledger.accounts.length === 0 ? (
              <p className="ledger-empty ledger-pad">
                This client has no account yet. It is created when they register.
              </p>
            ) : (
              <form className="admin-client-form" action={adjustClientBalance}>
                <input type="hidden" name="userId" value={user.id} />
                <label className="ledger-field">
                  <span>Account</span>
                  <select name="accountId" defaultValue={ledger.accounts[0].id}>
                    {ledger.accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name} {account.maskedNumber} · {account.currency} ·{" "}
                        {formatMoney(account.available, account.currency)} available
                      </option>
                    ))}
                  </select>
                </label>
                <div className="admin-form-row">
                  <label className="ledger-field">
                    <span>Direction</span>
                    <select name="direction" defaultValue="credit">
                      <option value="credit">Credit (add funds)</option>
                      <option value="debit">Debit (remove funds)</option>
                    </select>
                  </label>
                  <label className="ledger-field">
                    <span>Amount</span>
                    <input name="amount" type="number" min="0.01" step="0.01" inputMode="decimal" required placeholder="0.00" />
                  </label>
                </div>
                <label className="ledger-field">
                  <span>Reference</span>
                  <input name="reference" type="text" maxLength={200} placeholder="Shown to the client in their statement" />
                </label>
                <button className="primary-action" type="submit">{unfunded ? "Open with this deposit" : "Post entry"}</button>
              </form>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">Send a notice</h2>
                <p className="section-caption">Appears as a dialog for this client only</p>
              </div>
            </div>
            <form className="admin-client-form" action={sendNotice}>
              <input type="hidden" name="audience" value="one" />
              <input type="hidden" name="userId" value={user.id} />
              <label className="ledger-field">
                <span>Title</span>
                <input name="title" type="text" maxLength={160} required placeholder="Document required" />
              </label>
              <label className="ledger-field">
                <span>Severity</span>
                <select name="level" defaultValue="info">
                  <option value="info">Information</option>
                  <option value="warning">Warning</option>
                  <option value="critical">Critical</option>
                </select>
              </label>
              <label className="ledger-field">
                <span>Message</span>
                <textarea name="body" rows={3} maxLength={2000} required placeholder="What the client needs to do." />
              </label>
              <button className="primary-action" type="submit">Send notice</button>
            </form>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">Access</h2>
                <p className="section-caption">
                  {frozen
                    ? `Frozen on ${user.frozenAt ? shortDate(user.frozenAt) : "record"}`
                    : "Freezing blocks the workspace on the client's next request"}
                </p>
              </div>
            </div>
            {frozen ? (
              <>
                <p className="ledger-empty ledger-pad">
                  Reason shown to the client: <strong>{user.frozenReason ?? "No reason recorded"}</strong>
                </p>
                <form className="admin-client-form" action={unfreezeClient}>
                  <input type="hidden" name="userId" value={user.id} />
                  <button className="primary-action" type="submit">Restore access</button>
                </form>
              </>
            ) : (
              <form className="admin-client-form" action={freezeClient}>
                <input type="hidden" name="userId" value={user.id} />
                <label className="ledger-field">
                  <span>Reason</span>
                  <input name="reason" type="text" maxLength={200} required placeholder="Shown to the client" />
                </label>
                <button className="primary-action danger" type="submit">Freeze account</button>
              </form>
            )}
          </section>
        </div>
      </div>

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Accounts</h2>
            <p className="section-caption">{ledger.accounts.length} account(s) held by this client</p>
          </div>
        </div>
        {ledger.accounts.length === 0 ? (
          <div className="module-empty">
            <p className="empty-title">No accounts yet</p>
            <p className="empty-copy">The client opens accounts from their own portal.</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Type</th>
                  <th>Currency</th>
                  <th className="num">Balance</th>
                  <th className="num">Available</th>
                  <th>Opened</th>
                </tr>
              </thead>
              <tbody>
                {ledger.accounts.map((account) => (
                  <tr key={account.id} className="data-row">
                    <td>
                      <span className="cell-primary">{account.maskedNumber}</span>
                      <span className="cell-muted">{account.name}</span>
                    </td>
                    <td>{account.type}</td>
                    <td>{account.currency}</td>
                    <td className="num strong">{formatMoney(account.balance, account.currency)}</td>
                    <td className="num">{formatMoney(account.available, account.currency)}</td>
                    <td>{account.openedOn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Recent activity</h2>
            <p className="section-caption">
              {ledger.transactions.length} entries · {unread} unread notice(s)
            </p>
          </div>
        </div>
        {ledger.transactions.length === 0 ? (
          <div className="module-empty">
            <p className="empty-title">No activity yet</p>
            <p className="empty-copy">Deposits, trades and adjustments appear here.</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Type</th>
                  <th>Account</th>
                  <th className="num">Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {ledger.transactions.slice(0, 12).map((tx) => (
                  <tr key={tx.id} className="data-row">
                    <td>{tx.date}</td>
                    <td className="strong">{tx.description}</td>
                    <td>{tx.type}</td>
                    <td>{tx.account}</td>
                    <td className={`num strong ${tx.amount >= 0 ? "positive" : ""}`}>
                      {formatMoney(tx.amount, tx.currency)}
                    </td>
                    <td>
                      <span className={`status-badge ${tx.status === "Settled" ? "status-active" : "status-pending"}`}>
                        {tx.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}