import Link from "next/link";
import { ArrowUpRight, TrendingUp, Wallet, PieChart, Activity, ChevronRight, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { AreaChart, DonutChart, Sparkline, WeightBar } from "@/components/charts";
import { isBase } from "@/lib/client-data";
import { getClientDataset } from "@/lib/client-dataset";
import { formatDateRange, formatMoney, formatPct } from "@/lib/format";
import { getI18n, interpolate } from "@/lib/i18n";
import { overviewFor } from "@/lib/i18n/overview-copy";
import { buildPortfolioView, confirmedValuations, periodReturn } from "@/lib/portfolio/derive";

const ASSET_KEYS: Record<string, string> = {
  Equities: "asset.equity",
  "Fixed income": "asset.fixedIncome",
  Funds: "asset.fund",
  Commodities: "asset.commodity",
  Cash: "asset.cash"
} as const;

export default async function ClientOverviewPage() {
  const [dataset, { locale, t }] = await Promise.all([getClientDataset(), getI18n()]);
  const copy = overviewFor(locale);
  const { summary, allocation, accounts, holdings, transactions, performanceSeries, client } = dataset;
  const monthSeries = performanceSeries.map((point) => ({ label: point.label, value: point.portfolio }));
  const benchmarkSeries = performanceSeries.map((point) => ({ label: point.label, value: point.benchmark }));
  const portfolio = buildPortfolioView(dataset);
  const ytd = periodReturn(confirmedValuations(dataset), "YTD");

  const now = new Date();
  const range = formatDateRange(new Date(now.getFullYear(), 0, 1), now, locale);
  const mandate = summary.mandate.toLowerCase().includes("discretionary")
    ? copy.mandateDiscretionary
    : summary.mandate.toLowerCase().includes("advis")
      ? copy.mandateAdvisory
      : copy.mandateNone;
  const advisorLine = client.advisorAssigned ? client.advisor : copy.advisorPending;
  const lastSignIn = client.lastLogin === "First session" ? copy.firstSession : client.lastLogin;

  const assetLabel = (label: string) => {
    const key = ASSET_KEYS[label];
    return key ? t(key as Parameters<typeof t>[0]) : label;
  };

  const shortcuts = [
    {
      href: "/client/accounts",
      label: copy.accounts,
      detail: `${accounts.length} · ${formatMoney(summary.cash, "USD", true)}`,
      icon: Wallet
    },
    {
      href: "/client/portfolio",
      label: t("nav.portfolio"),
      detail: ytd ? formatPct(ytd.portfolioPct) : copy.portfolioPending,
      icon: PieChart
    },
    {
      href: "/client/holdings",
      label: copy.holdings,
      detail: `${holdings.length}`,
      icon: TrendingUp
    },
    {
      href: "/client/transactions",
      label: t("nav.transactions"),
      detail: `${transactions.length}`,
      icon: Activity
    }
  ];

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: t("nav.overview") }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">{copy.eyebrow} · {client.segment}</div>
          <h1 className="page-title">{interpolate(copy.greeting, { name: client.displayName.split(" ")[0] })}</h1>
          <p className="page-subtitle">
            {interpolate(copy.subtitle, {
              mandate,
              advisor: advisorLine,
              lastSignIn,
            })}
          </p>
        </div>
      </div>

      <section className="kpi-strip">
        <article className="panel kpi-card kpi-primary">
          <span className="kpi-label">{copy.totalWealth}</span>
          <strong className="kpi-value">{formatMoney(summary.totalWealth)}</strong>
          <span className={`kpi-delta ${summary.totalWealthChange >= 0 ? "positive" : "negative"}`}>
            <ArrowUpRight size={14} />
            {interpolate(copy.change, {
              amount: formatMoney(summary.totalWealthChange, "USD", true),
              pct: formatPct(summary.totalWealthChangePct),
              period: summary.totalWealthChangePeriod === "net contributions"
                ? (locale === "zh" ? "净入资" : "net contributions")
                : (locale === "zh" ? "本月" : "this month")
            })}
          </span>
          {summary.wealthTrend.length > 1 && (
            <Sparkline values={summary.wealthTrend} width={180} height={38} />
          )}
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">{copy.ytd}</span>
          <strong className="kpi-value">{ytd ? formatPct(ytd.portfolioPct) : "—"}</strong>
          <span className="kpi-foot">{ytd ? copy.ytdFoot : copy.ytdUnavailable}</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">{copy.invested}</span>
          <strong className="kpi-value">
            {portfolio.hasPositions ? formatMoney(summary.invested, "USD", true) : "—"}
          </strong>
          <span className="kpi-foot">
            {portfolio.hasPositions
              ? interpolate(copy.investedFoot, {
                  pct: summary.totalWealth > 0 ? ((summary.invested / summary.totalWealth) * 100).toFixed(1) : "0.0"
                })
              : copy.noPositionsTitle}
          </span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">{copy.unrealised}</span>
          <strong className="kpi-value">
            {portfolio.hasPositions ? formatMoney(summary.unrealisedBase, "USD", true) : "—"}
          </strong>
          <span className="kpi-foot">
            {portfolio.hasPositions
              ? interpolate(copy.unrealisedFoot, {
                  count: holdings.length,
                  unit: holdings.length === 1 ? copy.unitOne : copy.unitMany
                })
              : copy.noPositionsTitle}
          </span>
        </article>
      </section>

      <div className="dashboard-grid client-overview-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{copy.performance}</h2>
              <p className="section-caption">
                {ytd ? interpolate(copy.performanceCaption, { range }) : copy.ytdUnavailable}
              </p>
            </div>
            {performanceSeries.length > 1 && (
              <div className="chart-legend">
                <span className="legend-item"><i style={{ background: "#1f4938" }} /> {t("portfolio.performance.legend.portfolio")}</span>
                <span className="legend-item"><i style={{ background: "#c2cdc4" }} /> {t("portfolio.performance.legend.benchmark")}</span>
              </div>
            )}
          </div>
          <div className="panel-body">
            {performanceSeries.length > 1 ? (
              <AreaChart
                series={monthSeries}
                secondary={benchmarkSeries}
                height={210}
                label={copy.performance}
              />
            ) : (
              <p className="panel-empty-note">{copy.performanceEmpty}</p>
            )}
            <Link className="text-link" href="/client/portfolio">
              {t("nav.portfolio")}<ChevronRight size={14} />
            </Link>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{copy.allocation}</h2>
              <p className="section-caption">{copy.allocationCaption}</p>
            </div>
          </div>
          <div className="panel-body allocation-body">
            {allocation.length > 0 ? (
              <>
                <DonutChart
                  slices={allocation.map((slice) => ({
                    label: assetLabel(slice.label),
                    value: slice.value,
                    color: slice.color
                  }))}
                  centerLabel="100%"
                  centerSub={formatMoney(summary.invested, "USD", true)}
                  label={copy.allocation}
                />
                <ul className="allocation-legend">
                  {allocation.map((item) => (
                    <li key={item.label}>
                      <span className="legend-dot" style={{ background: item.color }} />
                      <span className="legend-label">{assetLabel(item.label)}</span>
                      <span className="legend-value">{item.value.toFixed(1)}%</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div>
                <p className="panel-empty-note">{copy.allocationEmpty}</p>
                <div className="empty-actions">
                  <Link className="row-action" href="/client/accounts">{copy.fundAccount}</Link>
                  <Link className="row-action muted" href="/client/holdings">{copy.goHoldings}</Link>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>


      <div className="section-heading">
        <div>
          <h2 className="section-title">{copy.accounts}</h2>
          <p className="section-caption">{copy.accountsCaption}</p>
        </div>
        <Link className="text-link" href="/client/accounts">{copy.viewAll}<ChevronRight size={14} /></Link>
      </div>
      <section className="panel table-panel">
        {accounts.length === 0 ? (
          <div className="module-empty">
            <span className="empty-icon"><Wallet size={18} aria-hidden="true" /></span>
            <p className="empty-title">{copy.noAccountsTitle}</p>
            <p className="empty-copy">{copy.noAccountsBody}</p>
            <div className="empty-actions">
              <Link className="row-action" href="/client/accounts">{copy.openAccount}</Link>
            </div>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">{copy.accounts}</th>
                  <th scope="col">{copy.colCurrency}</th>
                  <th scope="col" className="num">{copy.colBalance}</th>
                  <th scope="col" className="num">{copy.colAvailable}</th>
                  <th scope="col">{copy.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.id} className="data-row">
                    <td>
                      <span className="cell-primary">{account.maskedNumber}</span>
                      <span className="cell-muted">{account.name}</span>
                    </td>
                    <td>{account.currency}</td>
                    <td className="num strong">{formatMoney(account.balance, account.currency)}</td>
                    <td className="num">{formatMoney(account.available, account.currency)}</td>
                    <td>
                      <span className={`status-badge ${account.status === "Active" ? "status-active" : "status-pending"}`}>
                        {account.status}
                      </span>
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
          <h2 className="section-title">{copy.holdings}</h2>
          <p className="section-caption">{copy.holdingsCaption}</p>
        </div>
        <Link className="text-link" href="/client/holdings">{copy.viewAll}<ChevronRight size={14} /></Link>
      </div>
      <section className="panel table-panel">
        {holdings.length === 0 ? (
          <div className="module-empty">
            <span className="empty-icon"><TrendingUp size={18} aria-hidden="true" /></span>
            <p className="empty-title">{copy.noPositionsTitle}</p>
            <p className="empty-copy">{copy.noPositionsBody}</p>
            <div className="empty-actions">
              <Link className="row-action" href="/client/holdings">{copy.goHoldings}</Link>
            </div>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">{copy.colInstrument}</th>
                  <th scope="col">{copy.colAssetClass}</th>
                  <th scope="col" className="num">{copy.colValue}</th>
                  <th scope="col" className="num">{copy.colWeight}</th>
                  <th scope="col" className="num">{copy.colDay}</th>
                </tr>
              </thead>
              <tbody>
                {holdings.slice(0, 6).map((holding) => (
                  <tr key={holding.symbol} className="data-row">
                    <td>
                      <span className="cell-primary">{holding.symbol}</span>
                      <span className="cell-muted">{holding.name}</span>
                    </td>
                    <td>{holding.assetClass}</td>
                    <td className="num strong">
                      {formatMoney(holding.value, holding.currency)}
                      {!isBase(holding.currency) && (
                        <span className="amount-base">≈ {formatMoney(holding.baseValue)}</span>
                      )}
                    </td>
                    <td className="num">
                      <div className="weight-cell">
                        <WeightBar value={holding.weight} max={28} />
                        <span>{holding.weight.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className={`num ${holding.dayChangePct > 0 ? "positive" : holding.dayChangePct < 0 ? "negative" : ""}`}>
                      {formatPct(holding.dayChangePct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>


      <div className="dashboard-grid client-lower">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{copy.recent}</h2>
              <p className="section-caption">{copy.recentCaption}</p>
            </div>
            <Link className="text-link" href="/client/transactions">{copy.allActivity}<ChevronRight size={14} /></Link>
          </div>
          {transactions.length === 0 ? (
            <div className="module-empty">
              <span className="empty-icon"><Activity size={18} aria-hidden="true" /></span>
              <p className="empty-title">{copy.noActivityTitle}</p>
              <p className="empty-copy">{copy.noActivityBody}</p>
              <div className="empty-actions">
                <Link className="row-action" href="/client/accounts">{copy.fundAccount}</Link>
              </div>
            </div>
          ) : (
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
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{copy.mandateRisk}</h2>
              <p className="section-caption">{copy.mandateRiskCaption}</p>
            </div>
            <ShieldCheck size={17} className="muted-icon" />
          </div>
          <ul className="detail-list">
            <li><span>{copy.mandate}</span><strong>{mandate}</strong></li>
            <li><span>{copy.riskProfile}</span><strong>{client.riskProfile}</strong></li>
            <li><span>{copy.baseCurrency}</span><strong>{client.baseCurrency}</strong></li>
            <li><span>{copy.relationshipSince}</span><strong>{client.relationshipSince}</strong></li>
            <li><span>{copy.advisor}</span><strong>{advisorLine}</strong></li>
            <li><span>{copy.clientNumber}</span><strong>{client.clientNumber}</strong></li>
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

