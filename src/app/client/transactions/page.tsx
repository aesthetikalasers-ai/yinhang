import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { TransactionsTable } from "@/components/transactions-table";
import { toBase, fxAsOf } from "@/lib/client-data";
import { getClientDataset } from "@/lib/client-dataset";
import { formatMoney } from "@/lib/format";

export default async function ClientTransactionsPage() {
  const { transactions, summary, client } = await getClientDataset();
  // The ledger spans USD and CHF, so totals are translated into the base
  // currency before they are added together.
  const inflow = transactions
    .filter((t) => t.amount > 0)
    .reduce((s, t) => s + toBase(t.amount, t.currency), 0);
  const outflow = transactions
    .filter((t) => t.amount < 0)
    .reduce((s, t) => s + toBase(t.amount, t.currency), 0);
  const pending = transactions.filter((t) => t.status === "Pending").length;

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: "Client portal", href: "/client" }, { label: "Transactions" }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">Client portal · Transactions</div>
          <h1 className="page-title">Transactions</h1>
          <p className="page-subtitle">Recorded activity across all accounts, including settled and pending items.</p>
        </div>
        <span className="data-status"><span className="status-dot" /> {pending} pending settlement</span>
      </div>

      <section className="kpi-strip">
        <article className="panel kpi-card kpi-primary">
          <span className="kpi-label">Net movement</span>
          <strong className="kpi-value">{formatMoney(inflow + outflow)}</strong>
          <span className="kpi-delta positive">Across {transactions.length} entries · {client.baseCurrency}</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Cash in</span>
          <strong className="kpi-value positive">{formatMoney(inflow)}</strong>
          <span className="kpi-foot">Coupons, dividends and transfers</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Cash out</span>
          <strong className="kpi-value negative">{formatMoney(outflow)}</strong>
          <span className="kpi-foot">Purchases and management fees</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Income year to date</span>
          <strong className="kpi-value">{formatMoney(summary.incomeYtd, "USD", true)}</strong>
          <span className="kpi-foot">Dividends and coupons credited</span>
        </article>
      </section>

      <TransactionsTable transactions={transactions} />

      <p className="footnote">
        Totals are translated into {client.baseCurrency} at indicative rates as at {fxAsOf}; each entry is shown in the currency it was booked in.
      </p>
    </AppShell>
  );
}
