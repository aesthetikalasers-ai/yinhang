import Link from "next/link";
import { ArrowUpRight, TrendingUp, Wallet, PieChart, Activity, ChevronRight, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { AreaChart, DonutChart, Sparkline, WeightBar } from "@/components/charts";
import { isBase } from "@/lib/client-data";
import { getClientDataset } from "@/lib/client-dataset";
import { formatMoney, formatPct, formatQty } from "@/lib/format";

export default async function ClientPreviewPage() {
  const { summary, allocation, accounts, holdings, transactions, statements, performanceSeries, client } =
    await getClientDataset();

  const monthSeries = performanceSeries.map((point) => ({ label: point.label, value: point.portfolio }));
  const benchmarkSeries = performanceSeries.map((point) => ({ label: point.label, value: point.benchmark }));

  const shortcuts = [
    { href: "/client/accounts", label: "Accounts", detail: `${accounts.length} accounts · ${formatMoney(summary.cash, "USD", true)} cash`, icon: Wallet },
    { href: "/client/portfolio", label: "Portfolio", detail: `${formatPct(summary.ytdReturnPct)} year to date`, icon: PieChart },
    { href: "/client/holdings", label: "Holdings", detail: `${holdings.length} positions`, icon: TrendingUp },
    { href: "/client/transactions", label: "Transactions", detail: `${transactions.length} entries this period`, icon: Activity }
  ];

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: "Client portal", href: "/client" }, { label: "Overview" }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">Client portal · {client.segment}</div>
          <h1 className="page-title">Good morning, {client.displayName.split(" ")[0]}.</h1>
          <p className="page-subtitle">
            {summary.mandate} mandate ·{" "}
            {client.advisor === "Not assigned" ? "advisor to be assigned" : `advised by ${client.advisor}`} ·
            last sign-in {client.lastLogin}
          </p>
        </div>
        <span className="data-status"><span className="status-dot" /> Valued {client.valuationDate}</span>
      </div>

      <section className="kpi-strip">
        <article className="panel kpi-card kpi-primary">
          <span className="kpi-label">Total wealth</span>
          <strong className="kpi-value">{formatMoney(summary.totalWealth)}</strong>
          <span className={`kpi-delta ${summary.totalWealthChange >= 0 ? "positive" : "negative"}`}>
            <ArrowUpRight size={14} /> {formatMoney(summary.totalWealthChange)} ({formatPct(summary.totalWealthChangePct)}) {summary.totalWealthChangePeriod}
          </span>
          {summary.wealthTrend.length > 1 && (
            <Sparkline values={summary.wealthTrend} width={180} height={38} />
          )}
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Year to date</span>
          <strong className="kpi-value">{formatPct(summary.ytdReturnPct)}</strong>
          <span className="kpi-foot">12-month return {formatPct(summary.oneYearReturnPct)}</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Income year to date</span>
          <strong className="kpi-value">{formatMoney(summary.incomeYtd, "USD", true)}</strong>
          <span className="kpi-foot">Dividends and coupons received</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Unrealised gain</span>
          <strong className="kpi-value">{formatMoney(summary.unrealised, "USD", true)}</strong>
          <span className="kpi-foot">Across {holdings.length} positions</span>
        </article>
      </section>

      <div className="dashboard-grid client-overview-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Portfolio performance</h2>
              <p className="section-caption">Cumulative return, year to date · 1 Jan – 30 Nov 2025</p>
            </div>
            <div className="chart-legend">
              <span className="legend-item"><i style={{ background: "#1f4938" }} /> Portfolio</span>
              <span className="legend-item"><i style={{ background: "#c2cdc4" }} /> Benchmark</span>
            </div>
          </div>
          <div className="panel-body">
            {monthSeries.length > 0 ? (
              <AreaChart series={monthSeries} secondary={benchmarkSeries} label="Portfolio versus benchmark, year to date" height={200} />
            ) : (
              <p className="panel-empty-note">No valuation history yet. Performance appears after the first valuation.</p>
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Asset allocation</h2>
              <p className="section-caption">Investable portfolio, by market value</p>
            </div>
          </div>
          <div className="panel-body allocation-body">
            {allocation.length > 0 ? (
              <>
                <DonutChart
                  slices={allocation.map((a) => ({ label: a.label, value: a.value, color: a.color }))}
                  centerLabel="100%"
                  centerSub={formatMoney(summary.invested, "USD", true)}
                />
                <ul className="allocation-legend">
                  {allocation.map((item) => (
                    <li key={item.label}>
                      <span className="legend-dot" style={{ background: item.color }} />
                      <span className="legend-label">{item.label}</span>
                      <span className="legend-value">{item.value.toFixed(1)}%</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="panel-empty-note">No positions held. Allocation is shown once the portfolio is funded.</p>
            )}
          </div>
        </section>
      </div>

      <div className="section-heading">
        <div>
          <h2 className="section-title">Accounts</h2>
          <p className="section-caption">Balances by account and currency</p>
        </div>
        <Link className="text-link" href="/client/accounts">View all<ChevronRight size={14} /></Link>
      </div>
      <section className="panel table-panel">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Account</th>
                <th>Type</th>
                <th>Currency</th>
                <th className="num">Balance</th>
                <th className="num">Available</th>
                <th>Trend</th>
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
                  <td className="num strong" data-label="Balance">{formatMoney(acc.balance, acc.currency)}</td>
                  <td className="num" data-label="Available">{formatMoney(acc.available, acc.currency)}</td>
                  <td data-label="Trend"><Sparkline values={acc.trend} positive={acc.balance >= 0} /></td>
                  <td>
                    <span className={`status-badge ${acc.status === "Active" ? "status-active" : "status-pending"}`}>{acc.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="section-heading">
        <div>
          <h2 className="section-title">Holdings</h2>
          <p className="section-caption">Top positions by market value</p>
        </div>
        <Link className="text-link" href="/client/holdings">View all<ChevronRight size={14} /></Link>
      </div>
      <section className="panel table-panel">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Instrument</th>
                <th>Asset class</th>
                <th className="num">Quantity</th>
                <th className="num">Price</th>
                <th className="num">Market value</th>
                <th>Weight</th>
                <th className="num">Day</th>
              </tr>
            </thead>
            <tbody>
              {holdings.slice(0, 6).map((h) => (
                <tr key={h.symbol} className="data-row">
                  <td>
                    <span className="cell-primary">{h.symbol}</span>
                    <span className="cell-muted">{h.name}</span>
                  </td>
                  <td data-label="Class">{h.assetClass}</td>
                  <td className="num" data-label="Quantity">{formatQty(h.quantity)}</td>
                  <td className="num" data-label="Price">{h.price.toFixed(2)}</td>
                  <td className="num strong" data-label="Market value">
                    {formatMoney(h.value, h.currency)}
                    {!isBase(h.currency) && (
                      <span className="amount-base">≈ {formatMoney(h.baseValue)}</span>
                    )}
                  </td>
                  <td>
                    <div className="weight-cell">
                      <WeightBar value={h.weight} max={28} />
                      <span>{h.weight.toFixed(1)}%</span>
                    </div>
                  </td>
                  <td className={`num ${h.dayChangePct >= 0 ? "positive" : "negative"}`} data-label="Day">{formatPct(h.dayChangePct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="dashboard-grid client-lower">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Recent transactions</h2>
              <p className="section-caption">Settled and pending activity</p>
            </div>
            <Link className="text-link" href="/client/transactions">All activity<ChevronRight size={14} /></Link>
          </div>
          <ul className="activity-list">
            {transactions.slice(0, 5).map((tx) => (
              <li key={tx.id}>
                <div className="activity-main">
                  <strong>{tx.description}</strong>
                  <small>{tx.date} · {tx.account} · {tx.type}</small>
                </div>
                <span className={`activity-amount ${tx.amount >= 0 ? "positive" : ""}`}>
                  {formatMoney(tx.amount, tx.currency)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Mandate and risk</h2>
              <p className="section-caption">Current advisory parameters</p>
            </div>
            <ShieldCheck size={17} className="muted-icon" />
          </div>
          <ul className="detail-list">
            <li><span>Mandate</span><strong>{summary.mandate}</strong></li>
            <li><span>Risk profile</span><strong>{client.riskProfile}</strong></li>
            <li><span>Base currency</span><strong>{client.baseCurrency}</strong></li>
            <li><span>Relationship since</span><strong>{client.relationshipSince}</strong></li>
            <li><span>Advisor</span><strong>{client.advisor}</strong></li>
            <li><span>Client number</span><strong>{client.clientNumber}</strong></li>
          </ul>
        </section>
      </div>

      <section className="shortcut-grid">
        {shortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <Link className="shortcut-card panel" href={item.href} key={item.href}>
              <span className="shortcut-icon"><Icon size={18} /></span>
              <span className="shortcut-text">
                <span className="shortcut-title">{item.label}</span>
                <span className="shortcut-detail">{item.detail}</span>
              </span>
              <ChevronRight size={17} className="shortcut-arrow" />
            </Link>
          );
        })}
      </section>
    </AppShell>
  );
}
