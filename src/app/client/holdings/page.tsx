import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { TradePanel } from "@/components/trade-panel";
import { WeightBar, Sparkline } from "@/components/charts";
import { fxAsOf, isBase } from "@/lib/client-data";
import { getClientDataset } from "@/lib/client-dataset";
import { instruments } from "@/lib/ledger/instruments";
import { formatMoney, formatPct, formatQty } from "@/lib/format";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";

const ASSET_CLASS_LABELS: Record<string, string> = {
  Equity: "Equities",
  "Fixed income": "Fixed income",
  Fund: "Funds",
  Commodity: "Commodities",
  Cash: "Cash"
};

export default async function ClientHoldingsPage() {
  const { holdings, summary, client, investedBase, accounts } = await getClientDataset();
  const total = investedBase;
  const gainers = holdings.filter((h) => h.dayChangePct > 0).length;
  const losers = holdings.filter((h) => h.dayChangePct < 0).length;
  const best = holdings.length > 0 ? [...holdings].sort((a, b) => b.dayChangePct - a.dayChangePct)[0] : null;

  const byClass = Array.from(
    holdings.reduce((map, h) => {
      map.set(h.assetClass, (map.get(h.assetClass) ?? 0) + h.baseValue);
      return map;
    }, new Map<string, number>())
  ).sort((a, b) => b[1] - a[1]);

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: "Client portal", href: "/client" }, { label: "Holdings" }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">Client portal · Holdings</div>
          <h1 className="page-title">Holdings</h1>
          <p className="page-subtitle">Recorded positions with market value, weight and daily movement.</p>
        </div>
        <span className="data-status"><span className="status-dot" /> Valued {client.valuationDate}</span>
      </div>

      <section className="kpi-strip">
        <article className="panel kpi-card kpi-primary">
          <span className="kpi-label">Total market value</span>
          <strong className="kpi-value">{formatMoney(total)}</strong>
          <span className={`kpi-delta ${summary.portfolioDayChange >= 0 ? "positive" : "negative"}`}>
            {summary.portfolioDayChange >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
            {" "}{formatMoney(summary.portfolioDayChange)} ({formatPct(summary.portfolioDayChangePct)}) today
          </span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Positions</span>
          <strong className="kpi-value">{holdings.length}</strong>
          <span className="kpi-foot">{byClass.length} asset classes</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Gainers / losers</span>
          <strong className="kpi-value">{gainers} / {losers}</strong>
          <span className="kpi-foot">{best ? `Best performer ${best.symbol}` : "No positions held"}</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Unrealised gain</span>
          <strong className="kpi-value">{formatMoney(summary.unrealised, "USD", true)}</strong>
          <span className="kpi-foot">Against book cost</span>
        </article>
      </section>

      <TradePanel
        accounts={accounts
          .filter((account) => account.type === "Current")
          .map((account) => ({
            id: account.id,
            label: `${account.name} ${account.maskedNumber}`,
            currency: account.currency
          }))}
        instruments={instruments.map((item) => ({
          symbol: item.symbol,
          name: item.name,
          currency: item.currency,
          price: item.price
        }))}
      />

      <div className="section-heading">
        <div>
          <h2 className="section-title">Position register</h2>
          <p className="section-caption">Market value in instrument currency · totals in {client.baseCurrency}</p>
        </div>
        <span className="panel-note">{formatMoney(total, "USD", true)} total</span>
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
                <th className="num">Weight</th>
                <th className="num">Day</th>
                <th>Trend</th>
              </tr>
            </thead>
            <tbody>
              {holdings.map((h) => (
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
                  <td className="num" data-label="Weight">{h.weight.toFixed(1)}%</td>
                  <td className={`num ${h.dayChangePct >= 0 ? "positive" : "negative"}`} data-label="Day">{formatPct(h.dayChangePct)}</td>
                  <td>
                    <Sparkline
                      values={[h.price * 0.96, h.price * 0.985, h.price * 0.97, h.price * 1.01, h.price * 0.995, h.price]}
                      positive={h.dayChangePct >= 0}
                      width={72}
                      height={22}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="section-heading">
        <div>
          <h2 className="section-title">Exposure by asset class</h2>
          <p className="section-caption">Share of total market value</p>
        </div>
      </div>
      <section className="panel exposure-list-panel">
        <ul className="exposure-list">
          {byClass.map(([label, value]) => {
            const share = (value / total) * 100;
            return (
              <li key={label}>
                <span className="exposure-label">{ASSET_CLASS_LABELS[label] ?? label}</span>
                <div className="exposure-bar">
                  <WeightBar value={share} max={100} />
                </div>
                <span className="exposure-share">{share.toFixed(1)}%</span>
                <span className="exposure-value">{formatMoney(value, "USD", true)}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="footnote">
        <ArrowDownRight size={12} /> Prices reflect the latest recorded valuation snapshot. Movements are shown for the current business day. Non-USD positions are translated at indicative rates as at {fxAsOf}.
      </p>
    </AppShell>
  );
}
