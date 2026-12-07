import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronRight } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { WeightBar } from "@/components/charts";
import { TradePanel } from "@/components/trade-panel";
import { ProductShelf } from "@/components/product-shelf";
import { HoldingsRegister } from "@/components/holdings-register";
import { fxAsOfIso } from "@/lib/client-data";
import { getClientDataset } from "@/lib/client-dataset";
import { formatDate, formatMoney, formatPct } from "@/lib/format";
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

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.holdings") };
}

export default async function ClientHoldingsPage({
  searchParams
}: {
  searchParams: Promise<{ ok?: string; m?: string; product?: string }>;
}) {
  const { ok, m, product } = await searchParams;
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

  // The panel displays one amount without a currency, so only the accounts in
  // the client's base currency are counted. Adding a EUR balance to a USD one
  // would make the buying-power check wrong.
  const cashAccounts = accounts.filter(
    (account) => account.type === "Current" && account.currency === client.baseCurrency
  );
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
          <h1 className="page-title">{copy.holdings.title}</h1>
          <p className="page-subtitle">
            {copy.holdings.subtitle} · {interpolate(copy.holdings.asOf, { date: fxDate })}
          </p>
        </div>
        <Link className="text-link" href="/client/messages">
          {copy.supportEntry}<ChevronRight size={14} />
        </Link>
      </div>

      {/* With no positions every cell of the strip reads "—"; the shelf is the
          useful thing at the top of this page, so the strip steps aside. */}
      {holdings.length > 0 && (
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
      )}

      {/* Catalogue and ticket side by side: what can be bought, and the form
          that buys it. On narrow screens they stack in that order. */}
      <div className="workbench" id="trade">
        <ProductShelf
          products={instruments.map((item) => ({
            symbol: item.symbol,
            name: item.name,
            assetClass: item.assetClass,
            assetLabel: assetLabel(item.assetClass),
            currency: item.currency,
            price: item.price,
            dayChangePct: item.dayChangePct
          }))}
          labels={{
            title: copy.holdings.productsTitle,
            caption: copy.holdings.productsCaption,
            buy: copy.holdings.productsBuy,
            note: copy.holdings.productsNote,
            all: copy.holdings.all,
            asOf: interpolate(copy.holdings.asOf, { date: fxDate })
          }}
          highlight={product ?? null}
          buyDisabled={tradingBlocked}
        />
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
          fundHref="/client/accounts#transfer"
          fundLabel={copy.holdings.fundAccount}
          initialSymbol={product ?? null}
        />
      </div>

      <div className="section-heading">
        <div>
          <h2 className="display-h2">{copy.holdings.register}</h2>
          <p className="caption">
            {interpolate(copy.holdings.registerCaption, { currency: client.baseCurrency })}
          </p>
        </div>
        <span className="panel-note">
          {holdings.length > 0
            ? interpolate(copy.holdings.total, { value: formatMoney(total, "USD", true) })
            : copy.holdings.noPositions}
        </span>
      </div>

      <HoldingsRegister
        funded={availableCash > 0}
        labels={{
          instrument: copy.holdings.instrument,
          assetClass: copy.holdings.assetClass,
          quantity: copy.holdings.quantity,
          price: copy.holdings.price,
          marketValue: copy.holdings.marketValue,
          weight: copy.holdings.weight,
          day: copy.holdings.day,
          trend: copy.holdings.trend,
          costBasis: copy.holdings.costBasis,
          baseValue: copy.holdings.baseValue,
          unrealised: copy.holdings.unrealised,
          search: copy.holdings.search,
          all: copy.holdings.all,
          clear: copy.holdings.clear,
          export: copy.holdings.export,
          noMatch: copy.holdings.noMatch,
          emptyTitle: copy.holdings.emptyTitle,
          emptyBody: copy.holdings.emptyBody,
          fundAccount: copy.holdings.fundAccount,
          startTrade: copy.holdings.startTrade
        }}
        rows={holdings.map((holding) => ({
          symbol: holding.symbol,
          name: holding.name,
          assetClass: holding.assetClass,
          assetClassLabel: assetLabel(holding.assetClass),
          quantity: holding.quantity,
          price: holding.price,
          value: holding.value,
          baseValue: holding.baseValue,
          weight: holding.weight,
          dayChangePct: holding.dayChangePct,
          currency: holding.currency,
          costBase: holding.costBase
        }))}
      />

      {byClass.length > 0 && (
        <>
        <div className="section-heading">
          <div>
            <h2 className="display-h2">{copy.holdings.exposure}</h2>
            <p className="caption">{copy.holdings.exposureCaption}</p>
          </div>
        </div>
        <section className="panel exposure-list-panel">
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
        </section>
        </>
      )}

      {holdings.length > 0 && (
        <p className="footnote">
          {interpolate(copy.holdings.footnote, { date: fxDate })}
        </p>
      )}
    </AppShell>
  );
}
