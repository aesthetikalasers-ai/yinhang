import { Wallet, ArrowUpRight, ArrowDownRight, Landmark, CreditCard, PiggyBank } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { AccountActions } from "@/components/account-actions";
import { Sparkline } from "@/components/charts";
import { fxAsOf, isBase, toBase } from "@/lib/client-data";
import { getClientDataset } from "@/lib/client-dataset";
import { formatMoney, formatPct } from "@/lib/format";

const typeIcon = {
  Current: Wallet,
  Investment: Landmark,
  Deposit: PiggyBank,
  Credit: CreditCard
} as const;

export default async function ClientAccountsPage() {
  const { accounts, transactions, summary, client, assetsBase, liabilitiesBase } = await getClientDataset();
  // One account per client; the current account is the one shown on opening.
  const primary = accounts.find((item) => item.type === "Current") ?? accounts[0] ?? null;
  // No entries yet means the relationship team has not funded the account, which
  // is different from a balance that happens to be zero.
  const awaitingFunding = Boolean(primary) && transactions.length === 0;

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: "Client portal", href: "/client" }, { label: "Accounts" }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">Client portal · Accounts</div>
          <h1 className="page-title">Accounts</h1>
          <p className="page-subtitle">Consolidated balances across current, investment, deposit and credit facilities.</p>
        </div>
        <span className="data-status"><span className="status-dot" /> Valued {client.valuationDate}</span>
      </div>

      {primary && (
        <section className="panel account-hero">
          <div className="account-hero-top">
            <span className="account-hero-label">Your account</span>
            <span className="account-hero-number">{primary.maskedNumber} · {primary.currency}</span>
          </div>
          {awaitingFunding ? (
            <>
              <strong className="account-hero-balance">Awaiting funding</strong>
              <span className="account-hero-caption">
                Your relationship team is completing the opening deposit. It appears here as soon as it is booked.
              </span>
            </>
          ) : (
            <>
              <strong className="account-hero-balance">{formatMoney(primary.available, primary.currency)}</strong>
              <span className="account-hero-caption">Available to use</span>
            </>
          )}
          <dl className="account-hero-meta">
            <div><dt>Book balance</dt><dd>{formatMoney(primary.balance, primary.currency)}</dd></div>
            <div><dt>Opened</dt><dd>{primary.openedOn}</dd></div>
            <div><dt>Status</dt><dd>{primary.status}</dd></div>
          </dl>
        </section>
      )}

      <section className="kpi-strip">
        <article className="panel kpi-card kpi-primary">
          <span className="kpi-label">Total assets</span>
          <strong className="kpi-value">{formatMoney(assetsBase)}</strong>
          <span className="kpi-delta positive">
            <ArrowUpRight size={14} /> {formatMoney(summary.totalWealthChange)} ({formatPct(summary.totalWealthChangePct)}) this month
          </span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Liabilities</span>
          <strong className="kpi-value negative">{formatMoney(liabilitiesBase)}</strong>
          <span className="kpi-foot">Secured against portfolio collateral</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Invested</span>
          <strong className="kpi-value">{formatMoney(summary.invested, "USD", true)}</strong>
          <span className="kpi-foot">Wealth management account</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Available cash</span>
          <strong className="kpi-value">{formatMoney(summary.cash, "USD", true)}</strong>
          <span className="kpi-foot">Immediately available</span>
        </article>
      </section>

      <AccountActions
        accounts={accounts.map((account) => ({
          id: account.id,
          label: `${account.name} ${account.maskedNumber}`,
          currency: account.currency
        }))}
      />

      <div className="account-card-grid">
        {accounts.map((acc) => {
          const Icon = typeIcon[acc.type];
          const negative = acc.balance < 0;
          return (
            <article key={acc.id} className="panel account-card">
              <header>
                <span className="account-icon"><Icon size={17} /></span>
                <div className="account-heading">
                  <strong>{acc.name}</strong>
                  <small>{acc.maskedNumber} · {acc.currency}</small>
                </div>
                <span className={`status-badge ${acc.status === "Active" ? "status-active" : "status-pending"}`}>{acc.status}</span>
              </header>
              <div className="account-balance">
                <span className="account-balance-label">Book balance</span>
                <strong className={negative ? "negative" : ""}>{formatMoney(acc.balance, acc.currency)}</strong>
                {!isBase(acc.currency) && (
                  <span className="amount-base">≈ {formatMoney(toBase(acc.balance, acc.currency))}</span>
                )}
              </div>
              <div className="account-meta">
                <span>Available <strong>{formatMoney(acc.available, acc.currency)}</strong></span>
                <span>Opened <strong>{acc.openedOn}</strong></span>
              </div>
              <div className="account-trend">
                <Sparkline values={acc.trend} positive={!negative} width={150} height={30} />
                <span className={negative ? "negative" : "positive"}>
                  {negative ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}
                  {formatPct(((acc.trend[acc.trend.length - 1] - acc.trend[0]) / Math.abs(acc.trend[0])) * 100)}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <div className="section-heading">
        <div>
          <h2 className="section-title">Account register</h2>
          <p className="section-caption">Detail by account, currency and status</p>
        </div>
      </div>
      <section className="panel table-panel">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Account</th>
                <th>Type</th>
                <th>Currency</th>
                <th className="num">Book balance</th>
                <th className="num">Available</th>
                <th>Opened</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((acc) => (
                <tr key={acc.id} className="data-row">
                  <td>
                    <span className="cell-primary">{acc.maskedNumber}</span>
                    <span className="cell-muted">{acc.name}</span>
                  </td>
                  <td data-label="Type">{acc.type}</td>
                  <td data-label="Currency">{acc.currency}</td>
                  <td className={`num strong ${acc.balance < 0 ? "negative" : ""}`}>
                    {formatMoney(acc.balance, acc.currency)}
                    {!isBase(acc.currency) && (
                      <span className="amount-base">≈ {formatMoney(toBase(acc.balance, acc.currency))}</span>
                    )}
                  </td>
                  <td className="num">
                    {formatMoney(acc.available, acc.currency)}
                    {!isBase(acc.currency) && (
                      <span className="amount-base">≈ {formatMoney(toBase(acc.available, acc.currency))}</span>
                    )}
                  </td>
                  <td data-label="Opened">{acc.openedOn}</td>
                  <td>
                    <span className={`status-badge ${acc.status === "Active" ? "status-active" : "status-pending"}`}>{acc.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="footnote">
        Aggregates are translated into {client.baseCurrency} at indicative rates as at {fxAsOf}. Native balances are shown beneath each figure.
      </p>
    </AppShell>
  );
}
