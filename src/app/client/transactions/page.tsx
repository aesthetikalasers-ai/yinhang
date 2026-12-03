import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { TransactionsTable } from "@/components/transactions-table";
import { WeightBar } from "@/components/charts";
import { fxAsOfIso, toBase } from "@/lib/client-data";
import { getClientDataset } from "@/lib/client-dataset";
import { formatDate, formatMoney } from "@/lib/format";
import { getI18n, interpolate } from "@/lib/i18n";
import { clientFor } from "@/lib/i18n/client-copy";
import { translateTransactionDescription } from "@/lib/i18n/tx-description";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.transactions") };
}

export default async function ClientTransactionsPage() {
  const [{ transactions, client }, { locale, t }] = await Promise.all([
    getClientDataset(),
    getI18n()
  ]);
  const copy = clientFor(locale).transactions;
  const list = transactions.map((tx) => ({ ...tx, description: translateTransactionDescription(tx.description, locale) }));

  const inflow = transactions
    .filter((item) => item.amount > 0)
    .reduce((sum, item) => sum + toBase(item.amount, item.currency), 0);
  const outflow = transactions
    .filter((item) => item.amount < 0)
    .reduce((sum, item) => sum + toBase(item.amount, item.currency), 0);
  const pending = list.filter((item) => item.status === "Pending").length;
  const pendingTotal = list
    .filter((item) => item.status === "Pending")
    .reduce((sum, item) => sum + Math.abs(toBase(item.amount, item.currency)), 0);

  // Activity mix by transaction type, translated into base currency first.
  const byType = Array.from(
    list.reduce((map, item) => {
      const value = Math.abs(toBase(item.amount, item.currency));
      map.set(item.type, (map.get(item.type) ?? 0) + value);
      return map;
    }, new Map<string, number>())
  ).sort((a, b) => b[1] - a[1]);
  const typeTotal = byType.reduce((sum, [, value]) => sum + value, 0);
  const typeLabel = (type: string) => {
    const key = {
      Buy: "typeBuy",
      Sell: "typeSell",
      Dividend: "typeDividend",
      Coupon: "typeCoupon",
      Fee: "typeFee",
      Transfer: "typeTransfer",
      Deposit: "typeDeposit",
      Withdrawal: "typeWithdrawal"
    }[type] as keyof typeof copy | undefined;
    return key ? copy[key] : type;
  };

  const fxDate = formatDate(fxAsOfIso, locale);

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: t("nav.overview"), href: "/client" }, { label: copy.title }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">{copy.eyebrow}</div>
          <h1 className="page-title">{copy.title}</h1>
          <p className="page-subtitle">{copy.subtitle}</p>
        </div>
        <span className="data-status">
          <span className="status-dot" />
          {interpolate(copy.pendingSettlement, { count: pending })}
        </span>
      </div>

      {list.length > 0 && (
        <section className="kpi-strip">
        <article className="panel kpi-card kpi-primary">
          <span className="kpi-label">{copy.netMovement}</span>
          <strong className="kpi-value">{formatMoney(inflow + outflow)}</strong>
          <span className="kpi-delta positive">
            {interpolate(copy.entries, { count: list.length, currency: client.baseCurrency })}
          </span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">{copy.cashIn}</span>
          <strong className="kpi-value positive">{formatMoney(inflow)}</strong>
          <span className="kpi-foot">{copy.cashInFoot}</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">{copy.cashOut}</span>
          <strong className="kpi-value negative">{formatMoney(outflow)}</strong>
          <span className="kpi-foot">{copy.cashOutFoot}</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">{copy.pendingTotal}</span>
          <strong className="kpi-value">{formatMoney(pendingTotal)}</strong>
          <span className="kpi-foot">{interpolate(copy.pendingFoot, { count: pending })}</span>
        </article>
        </section>
      )}

      {byType.length > 0 && (
        <section className="panel exposure-list-panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{copy.activityMix}</h2>
              <p className="section-caption">{copy.activityMixCaption}</p>
            </div>
          </div>
          <ul className="exposure-list">
            {byType.map(([type, value]) => {
              const share = typeTotal > 0 ? (value / typeTotal) * 100 : 0;
              return (
                <li key={type}>
                  <span className="exposure-label">{typeLabel(type)}</span>
                  <div className="exposure-bar"><WeightBar value={share} max={100} /></div>
                  <span className="exposure-share">{share.toFixed(1)}%</span>
                  <span className="exposure-value">{formatMoney(value, client.baseCurrency, true)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <TransactionsTable transactions={list} labels={copy} locale={locale} />

      {list.length > 0 && (
        <p className="footnote">
          {interpolate(copy.footnote, { currency: client.baseCurrency, date: fxDate })}
        </p>
      )}
    </AppShell>
  );
}
