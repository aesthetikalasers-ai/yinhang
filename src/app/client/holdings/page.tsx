import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Briefcase, ChevronRight } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { Sparkline, WeightBar } from "@/components/charts";
import { TradePanel } from "@/components/trade-panel";
import { fxAsOfIso, isBase } from "@/lib/client-data";
import { getClientDataset } from "@/lib/client-dataset";
import { formatDate, formatMoney, formatPct, formatQty } from "@/lib/format";
import { getI18n, interpolate } from "@/lib/i18n";
import { bankingFor } from "@/lib/i18n/banking-copy";
import type { MessageKey } from "@/lib/i18n/messages/en";
import { instruments } from "@/lib/ledger/instruments";

const ASSET_CLASS_KEYS: Record<string, MessageKey> = {
  Equity: "asset.equity",
  "Fixed income": "asset.fixedIncome",
  Fund: "asset.fund",
  Commodity: "asset.commodity",
  Cash: "asset.cash"
};

export default async function ClientHoldingsPage({
  searchParams
}: {
  searchParams: Promise<{ ok?: string; m?: string }>;
}) {
  const { ok, m } = await searchParams;
  const [{ holdings, summary, client, investedBase, accounts }, { locale, t }] = await Promise.all([
    getClientDataset(),
    getI18n()
  ]);
  const copy = bankingFor(locale);
  const total = investedBase;
  const gainers = holdings.filter((holding) => holding.dayChangePct > 0).length;
  const losers = holdings.filter((holding) => holding.dayChangePct < 0).length;
  const best = holdings.length > 0
    ? [...holdings].sort((a, b) => b.dayChangePct - a.dayChangePct)[0]
    : null;

  const byClass = Array.from(
    holdings.reduce((map, holding) => {
      map.set(holding.assetClass, (map.get(holding.assetClass) ?? 0) + holding.baseValue);
      return map;
    }, new Map<string, number>())
  ).sort((a, b) => b[1] - a[1]);

  const cashAccounts = accounts.filter((account) => account.type === "Current");
  const availableCash = cashAccounts.reduce((sum, account) => sum + account.available, 0);
  const fxDate = formatDate(fxAsOfIso, locale);
  const assetLabel = (key: string) => t(ASSET_CLASS_KEYS[key] ?? "asset.cash");
  const tradingBlocked = client.tradingFrozen
    ? interpolate(copy.holdings.tradingRestricted, {
        reason: client.restrictionReason ?? t("shared.notAvailable")
      })
    : null;

  return (
    <AppShell area="client">
      <Breadcrumb
        items={[
          { label: t("nav.overview"), href: "/client" },
          { label: copy.holdings.title }
        ]}
      />
      {ok === "trade" && m && (
        <p className="form-success" role="status">{m.slice(0, 200)}</p>
      )}

      <div className="page-heading">
        <div>
          <div className="eyebrow">{copy.holdings.eyebrow}</div>
          <h1 className="page-title">{copy.holdings.title}</h1>
          <p className="page-subtitle">
            {copy.holdings.subtitle} · {interpolate(copy.holdings.asOf, { date: fxDate })}
          </p>
        </div>
        <Link className="text-link" href="/client/messages">
          {copy.supportEntry}<ChevronRight size={14} />
        </Link>
      </div>

      <section className="kpi-strip">
        <article className="panel kpi-card kpi-primary">
          <span className="kpi-label">{copy.holdings.totalValue}</span>
          <strong className="kpi-value">{holdings.length > 0 ? formatMoney(total) : "—"}</strong>
          {holdings.length > 0 ? (
            <span className={`kpi-delta ${summary.portfolioDayChange >= 0 ? "positive" : "negative"}`}>
              {summary.portfolioDayChange >= 0
                ? <ArrowUpRight size={14} />
                : <ArrowDownRight size={14} />}
              {" "}
              {interpolate(copy.holdings.todayChange, {
                amount: formatMoney(summary.portfolioDayChange, "USD", true),
                pct: formatPct(summary.portfolioDayChangePct)
              })}
            </span>
          ) : (
            <span className="kpi-foot">{copy.holdings.noPositions}</span>
          )}
        </article>

        <article className="panel kpi-card">
          <span className="kpi-label">{copy.holdings.positions}</span>
          <strong className="kpi-value">{holdings.length}</strong>
          <span className="kpi-foot">
            {interpolate(copy.holdings.assetClasses, {
              count: byClass.length,
              unit: byClass.length === 1 ? copy.holdings.assetClassOne : copy.holdings.assetClassMany
            })}
          </span>
        </article>

        <article className="panel kpi-card">
          <span className="kpi-label">{copy.holdings.movers}</span>
          <strong className="kpi-value">{gainers} / {losers}</strong>
          <span className="kpi-foot">
            {best
              ? interpolate(copy.holdings.bestPerformer, { symbol: best.symbol })
              : copy.holdings.noPositions}
          </span>
        </article>

        <article className="panel kpi-card">
          <span className="kpi-label">{copy.holdings.unrealised}</span>
          <strong className="kpi-value">
            {holdings.length > 0 ? formatMoney(summary.unrealisedBase, "USD", true) : "—"}
          </strong>
          <span className="kpi-foot">
            {holdings.length > 0 ? copy.holdings.againstCost : copy.holdings.noPositions}
          </span>
        </article>
      </section>

      <TradePanel
        accounts={cashAccounts.map((account) => ({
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
        labels={copy.trade}
        disabledReason={tradingBlocked}
        hasPositions={holdings.length > 0}
        funded={availableCash > 0}
        availableCash={availableCash}
        fundHref="/client/accounts"
        fundLabel={copy.holdings.fundAccount}
      />

      <div className="section-heading">
        <div>
          <h2 className="section-title">{copy.holdings.register}</h2>
          <p className="section-caption">
            {interpolate(copy.holdings.registerCaption, { currency: client.baseCurrency })}
          </p>
        </div>
        <span className="panel-note">
          {holdings.length > 0
            ? interpolate(copy.holdings.total, { value: formatMoney(total, "USD", true) })
            : copy.holdings.noPositions}
        </span>
      </div>

      <section className="panel table-panel">
        {holdings.length === 0 ? (
          <div className="module-empty">
            <span className="empty-icon"><Briefcase size={18} aria-hidden="true" /></span>
            <p className="empty-title">{copy.holdings.emptyTitle}</p>
            <p className="empty-copy">{copy.holdings.emptyBody}</p>
            <div className="empty-actions">
              <Link className="row-action" href="/client/accounts">{copy.holdings.fundAccount}</Link>
            </div>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">{copy.holdings.instrument}</th>
                  <th scope="col">{copy.holdings.assetClass}</th>
                  <th scope="col" className="num">{copy.holdings.quantity}</th>
                  <th scope="col" className="num">{copy.holdings.price}</th>
                  <th scope="col" className="num">{copy.holdings.marketValue}</th>
                  <th scope="col" className="num">{copy.holdings.weight}</th>
                  <th scope="col" className="num">{copy.holdings.day}</th>
                  <th scope="col">{copy.holdings.trend}</th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((holding) => (
                  <tr
                    key={holding.symbol}
                    id={`position-${encodeURIComponent(holding.symbol)}`}
                    className="data-row"
                  >
                    <td>
                      <span className="cell-primary">{holding.symbol}</span>
                      <span className="cell-muted">{holding.name}</span>
                    </td>
                    <td data-label={copy.holdings.assetClass}>{assetLabel(holding.assetClass)}</td>
                    <td className="num" data-label={copy.holdings.quantity}>{formatQty(holding.quantity)}</td>
                    <td className="num" data-label={copy.holdings.price}>{holding.price.toFixed(2)}</td>
                    <td className="num strong" data-label={copy.holdings.marketValue}>
                      {formatMoney(holding.value, holding.currency)}
                      {!isBase(holding.currency) && (
                        <span className="amount-base">≈ {formatMoney(holding.baseValue)}</span>
                      )}
                    </td>
                    <td className="num" data-label={copy.holdings.weight}>{holding.weight.toFixed(1)}%</td>
                    <td
                      className={`num ${holding.dayChangePct > 0 ? "positive" : holding.dayChangePct < 0 ? "negative" : ""}`}
                      data-label={copy.holdings.day}
                    >
                      {formatPct(holding.dayChangePct)}
                    </td>
                    <td>
                      <Sparkline
                        values={[holding.price * 0.96, holding.price * 0.985, holding.price * 0.97, holding.price * 1.01, holding.price * 0.995, holding.price]}
                        positive={holding.dayChangePct >= 0}
                        width={72}
                        height={22}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="section-heading">
        <div>
          <h2 className="section-title">{copy.holdings.exposure}</h2>
          <p className="section-caption">{copy.holdings.exposureCaption}</p>
        </div>
      </div>
      <section className="panel exposure-list-panel">
        {byClass.length === 0 ? (
          <div className="module-empty">
            <span className="empty-icon"><Briefcase size={18} aria-hidden="true" /></span>
            <p className="empty-title">{copy.holdings.exposureEmptyTitle}</p>
            <p className="empty-copy">{copy.holdings.exposureEmptyBody}</p>
          </div>
        ) : (
          <ul className="exposure-list">
            {byClass.map(([label, value]) => {
              const share = total > 0 ? (value / total) * 100 : 0;
              return (
                <li key={label}>
                  <span className="exposure-label">{assetLabel(label)}</span>
                  <div className="exposure-bar">
                    <WeightBar value={share} max={100} />
                  </div>
                  <span className="exposure-share">{share.toFixed(1)}%</span>
                  <span className="exposure-value">{formatMoney(value, "USD", true)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {holdings.length > 0 && (
        <p className="footnote">
          {interpolate(copy.holdings.footnote, { date: fxDate })}
        </p>
      )}
    </AppShell>
  );
}
