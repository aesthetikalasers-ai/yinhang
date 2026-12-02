import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { AreaChart, DonutChart, WeightBar } from "@/components/charts";
import { isBase } from "@/lib/client-data";
import { getClientDataset } from "@/lib/client-dataset";
import { formatMoney, formatPct } from "@/lib/format";
import { ArrowUpRight } from "lucide-react";

export default async function ClientPortfolioPage() {
  const { allocation, summary, performanceSeries, holdings, client } = await getClientDataset();
  const monthSeries = performanceSeries.map((p) => ({ label: p.label, value: p.portfolio }));
  const benchmarkSeries = performanceSeries.map((p) => ({ label: p.label, value: p.benchmark }));
  const excess = summary.ytdReturnPct - summary.benchmarkYtdPct;

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: "Client portal", href: "/client" }, { label: "Portfolio" }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">Client portal · Portfolio</div>
          <h1 className="page-title">Portfolio</h1>
          <p className="page-subtitle">{summary.mandate} mandate · base currency {client.baseCurrency} · valued {client.valuationDate}</p>
        </div>
        <span className="data-status"><span className="status-dot" /> {formatPct(summary.ytdReturnPct)} year to date</span>
      </div>

      <section className="kpi-strip">
        <article className="panel kpi-card kpi-primary">
          <span className="kpi-label">Portfolio value</span>
          <strong className="kpi-value">{formatMoney(summary.invested)}</strong>
          <span className={`kpi-delta ${summary.portfolioDayChange >= 0 ? "positive" : "negative"}`}>
            <ArrowUpRight size={14} /> {formatMoney(summary.portfolioDayChange)} ({formatPct(summary.portfolioDayChangePct)}) today
          </span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Month to date</span>
          <strong className="kpi-value">{formatPct(summary.mtdReturnPct)}</strong>
          <span className="kpi-foot">Year to date {formatPct(summary.ytdReturnPct)}</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Excess vs benchmark</span>
          <strong className="kpi-value">{formatPct(excess)}</strong>
          <span className="kpi-foot">Benchmark {formatPct(summary.benchmarkYtdPct)} YTD</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Income received</span>
          <strong className="kpi-value">{formatMoney(summary.incomeYtd, "USD", true)}</strong>
          <span className="kpi-foot">Dividends and coupons</span>
        </article>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Valuation history</h2>
            <p className="section-caption">Cumulative return, year to date · 1 Jan – 30 Nov 2025</p>
          </div>
          <div className="chart-legend">
            <span className="legend-item"><i style={{ background: "#1f4938" }} /> Portfolio</span>
            <span className="legend-item"><i style={{ background: "#c2cdc4" }} /> Benchmark</span>
          </div>
        </div>
        <div className="panel-body">
          {monthSeries.length > 0 ? (
            <AreaChart series={monthSeries} secondary={benchmarkSeries} label="Portfolio valuation history" height={230} />
          ) : (
            <p className="panel-empty-note">No valuation history yet. Performance appears after the first valuation.</p>
          )}
        </div>
      </section>

      <div className="dashboard-grid client-overview-grid" style={{ marginTop: 18 }}>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Asset allocation</h2>
              <p className="section-caption">Current weight by market value</p>
            </div>
            <span className="panel-note">Drift within tolerance</span>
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

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Allocation detail</h2>
              <p className="section-caption">Market value by asset class</p>
            </div>
          </div>
          <div className="panel-body">
            <ul className="exposure-list">
              {allocation.map((item) => (
                <li key={item.label}>
                  <span className="exposure-label">{item.label}</span>
                  <div className="exposure-bar"><WeightBar value={item.value} max={50} color={item.color} /></div>
                  <span className="exposure-share">{item.value.toFixed(1)}%</span>
                  <span className="exposure-value">{formatMoney(item.amount, "USD", true)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <div className="section-heading">
        <div>
          <h2 className="section-title">Largest positions</h2>
          <p className="section-caption">Top five by market value</p>
        </div>
      </div>
      <section className="panel table-panel">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Instrument</th>
                <th>Asset class</th>
                <th className="num">Market value</th>
                <th className="num">Weight</th>
                <th className="num">Day</th>
              </tr>
            </thead>
            <tbody>
              {holdings.slice(0, 5).map((h) => (
                <tr key={h.symbol} className="data-row">
                  <td>
                    <span className="cell-primary">{h.symbol}</span>
                    <span className="cell-muted">{h.name}</span>
                  </td>
                  <td>{h.assetClass}</td>
                  <td className="num strong">
                    {formatMoney(h.value, h.currency)}
                    {!isBase(h.currency) && (
                      <span className="amount-base">≈ {formatMoney(h.baseValue)}</span>
                    )}
                  </td>
                  <td className="num">{h.weight.toFixed(1)}%</td>
                  <td className={`num ${h.dayChangePct >= 0 ? "positive" : "negative"}`}>{formatPct(h.dayChangePct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
