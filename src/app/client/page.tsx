import type { Metadata } from "next";
import Link from "next/link";
import { TrendingUp, Wallet, PieChart, Activity, ChevronRight, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { AreaChart, DonutChart, WeightBar } from "@/components/charts";
import { isBase } from "@/lib/client-data";
import { getClientDataset } from "@/lib/client-dataset";
import { NoticeBanner } from "@/components/notice-banner";
import { listNotices, localizeStarterNotice } from "@/lib/notification/store";
import { getSessionUser } from "@/lib/auth/user";
import { formatDate, formatDateRange, formatMoney, formatPct, formatTime } from "@/lib/format";
import { getI18n, interpolate } from "@/lib/i18n";
import { clientFor } from "@/lib/i18n/client-copy";
import { overviewFor } from "@/lib/i18n/overview-copy";
import type { MessageKey } from "@/lib/i18n/messages/en";
import { relationshipLabel } from "@/lib/i18n/relationship-label";
import { ledgerTypeLabel } from "@/lib/i18n/ledger-labels";
import { translateTransactionDescription } from "@/lib/i18n/tx-description";
import { segmentLabel } from "@/lib/i18n/segment";
import { buildPortfolioView, confirmedValuations, periodReturn } from "@/lib/portfolio/derive";
import { Badge } from "@/components/ui/badge";
import { KpiCard } from "@/components/ui/kpi-card";
import { DataTable } from "@/components/ui/data-table";

const ASSET_KEYS: Record<string, string> = {
  Equities: "asset.equity",
  "Fixed income": "asset.fixedIncome",
  Funds: "asset.fund",
  Commodities: "asset.commodity",
  Cash: "asset.cash"
} as const;

const ASSET_CLASS_KEYS: Record<string, MessageKey> = {
  Equity: "asset.equity",
  "Fixed income": "asset.fixedIncome",
  Fund: "asset.fund",
  Commodity: "asset.commodity",
  Cash: "asset.cash"
};

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.overview") };
}

export default async function ClientOverviewPage() {
  const [dataset, { locale, t }, user] = await Promise.all([
    getClientDataset(),
    getI18n(),
    getSessionUser()
  ]);
  const clientCopy = clientFor(locale);
  const accountTypeLabel = (account: { name: string; type: string }) => {
    if (account.type === "Current") return clientCopy.accounts.typeCurrent;
    if (account.type === "Investment") return clientCopy.accounts.typeInvestment;
    if (account.type === "Deposit") return clientCopy.accounts.typeDeposit;
    if (account.type === "Credit") return clientCopy.accounts.typeCredit;
    return account.name;
  };

  const copy = overviewFor(locale);

  // Unread notices live on the overview only: they are a landing-page reminder,
  // not something that follows the client from page to page.
  const unreadNotices = user
    ? (await listNotices(user.id).catch(() => []))
        .filter((notice) => !notice.readAt)
        .map((notice) => localizeStarterNotice(notice, locale))
    : [];
  const { summary, allocation, accounts, holdings, transactions, performanceSeries, client } = dataset;

  // A brand-new client would otherwise meet five identical empty panels, each
  // four layers deep, saying "nothing here yet". Collapse them into the single
  // action that actually advances the account, and drop the panels that can only
  // be empty because of it.
  const hasAccounts = accounts.length > 0;
  const hasHoldings = holdings.length > 0;
  const hasActivity = transactions.length > 0;
  const needsAccount = !hasAccounts;
  const needsFunding = hasAccounts && summary.totalWealth === 0;
  const needsPosition = hasAccounts && !needsFunding && !hasHoldings && !client.tradingFrozen;
  const nextStep = needsAccount
    ? { kicker: copy.nextStep, title: copy.noAccountsTitle, body: copy.noAccountsBody, label: copy.openAccount, href: "/client/accounts" }
    : needsFunding && !client.accountsFrozen
      ? { kicker: copy.nextStep, title: copy.fundAccount, body: copy.fundAccountBody, label: copy.fundAccount, href: "/client/accounts" }
      : needsPosition
        ? { kicker: copy.nextStep, title: copy.noPositionsTitle, body: copy.noPositionsBody, label: copy.goHoldings, href: "/client/holdings" }
        : null;
  const portfolioStarted = hasHoldings || performanceSeries.length > 1;

  const monthSeries = performanceSeries.map((point) => ({ label: point.label, value: point.portfolio }));
  const benchmarkSeries = performanceSeries.map((point) => ({ label: point.label, value: point.benchmark }));
  const portfolio = buildPortfolioView(dataset);
  const ytd = periodReturn(confirmedValuations(dataset), "YTD");
  // A funded account with no positions and no valuation history has nothing to
  // say about YTD, invested value or unrealised gain. Three cards of "—" read as
  // broken data; the total-wealth card and the panels below carry the message.
  const showPerformanceKpis = Boolean(ytd) || portfolio.hasPositions;

  const now = new Date();
  const range = formatDateRange(new Date(now.getFullYear(), 0, 1), now, locale);
  // `lastLogin` is pre-formatted in English for the session label; the overview
  // formats the stored timestamp in the reader's own language instead.
  const lastLoginDate = client.lastLoginAt ? new Date(client.lastLoginAt) : null;
  const hasLastLogin = lastLoginDate !== null && !Number.isNaN(lastLoginDate.getTime());
  const lastSignIn =
    hasLastLogin && lastLoginDate
      ? `${lastLoginDate.toDateString() === now.toDateString() ? copy.today : formatDate(lastLoginDate, locale)} · ${formatTime(lastLoginDate, locale)}`
      : copy.firstSession;

  const assetLabel = (label: string) => {
    const key = ASSET_KEYS[label];
    return key ? t(key as Parameters<typeof t>[0]) : label;
  };

  const shortcuts = [
    { href: "/client/accounts", label: copy.accounts, detail: `${accounts.length} · ${formatMoney(summary.cash, "USD", true)}`, icon: Wallet },
    { href: "/client/portfolio", label: t("nav.portfolio"), detail: ytd ? formatPct(ytd.portfolioPct) : copy.portfolioPending, icon: PieChart },
    { href: "/client/holdings", label: copy.holdings, detail: `${holdings.length}`, icon: TrendingUp },
    { href: "/client/transactions", label: t("nav.transactions"), detail: `${transactions.length}`, icon: Activity }
  ];

  const visibleHoldings = holdings.slice(0, 6);

  // Time-of-day greeting. Rendered on the server for each request, so it is
  // correct on the first paint instead of being patched in by the browser.
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? copy.greetings.morning : hour < 18 ? copy.greetings.afternoon : copy.greetings.evening;

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: t("nav.overview") }]} />
      {unreadNotices.length > 0 && (
        <NoticeBanner
          notices={unreadNotices.map((notice) => ({
            id: notice.id,
            title: notice.title,
            body: notice.body,
            level: notice.level,
            createdAt: formatDate(notice.createdAt, locale)
          }))}
          labels={{
            info: clientFor(locale).notifications.levelInfo,
            warning: clientFor(locale).notifications.levelWarning,
            critical: clientFor(locale).notifications.levelCritical,
            dismiss: t("action.dismiss")
          }}
        />
      )}
      <div className="page-heading">
        <div>
          <div className="page-heading-line">
            <h1 className="page-title">{interpolate(greeting, { name: client.displayName.split(" ")[0] })}</h1>
            <Badge variant="default">{segmentLabel(client.segment, t)}</Badge>
          </div>
          <p className="page-subtitle">
            {interpolate(copy.subtitle, { lastSignIn })}
          </p>
        </div>
      </div>

      <section className="kpi-strip">
        <KpiCard
          className="kpi-primary"
          label={copy.totalWealth}
          value={formatMoney(summary.totalWealth, "USD")}
          delta={{
            amount: summary.totalWealthChange,
            pct: summary.totalWealthChangePct,
            period:
              summary.totalWealthChangePeriod === "net contributions"
                ? t("overview.netContributions")
                : t("overview.thisMonth"),
            positive: summary.totalWealthChange >= 0
          }}
          trend={summary.wealthTrend.length > 1 ? summary.wealthTrend : undefined}
        />
        {showPerformanceKpis && (
          <>
            <KpiCard
              label={copy.ytd}
              value={ytd ? formatPct(ytd.portfolioPct) : "—"}
              footer={ytd ? copy.ytdFoot : undefined}
            />
            <KpiCard
              label={copy.invested}
              value={portfolio.hasPositions ? formatMoney(summary.invested, "USD") : "—"}
              footer={
                portfolio.hasPositions
                  ? interpolate(copy.investedFoot, {
                      pct:
                        summary.totalWealth > 0
                          ? ((summary.invested / summary.totalWealth) * 100).toFixed(1)
                          : "0.0"
                    })
                  : undefined
              }
            />
            <KpiCard
              label={copy.unrealised}
              value={portfolio.hasPositions ? formatMoney(summary.unrealisedBase, "USD") : "—"}
              footer={
                portfolio.hasPositions
                  ? interpolate(copy.unrealisedFoot, {
                      count: holdings.length,
                      unit: holdings.length === 1 ? copy.unitOne : copy.unitMany
                    })
                  : undefined
              }
            />
          </>
        )}
      </section>

      {nextStep && (
        <section className="panel next-step-card">
          <div className="next-step-body">
            <span className="next-step-kicker">{nextStep.kicker}</span>
            <h2 className="next-step-title">{nextStep.title}</h2>
            <p className="next-step-copy">{nextStep.body}</p>
            <Link className="primary-action next-step-action" href={nextStep.href}>
              {nextStep.label} <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}

      {(portfolioStarted || allocation.length > 0) && (
      <div className="dashboard-grid client-overview-grid">
        {portfolioStarted && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="display-h3">{copy.performance}</h2>
              <p className="caption">
                {ytd ? interpolate(copy.performanceCaption, { range }) : copy.portfolioPending}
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
              <AreaChart series={monthSeries} secondary={benchmarkSeries} height={210} label={copy.performance} />
            ) : (
              <p className="panel-empty-note">{copy.performanceEmpty}</p>
            )}
            <Link className="text-link" href="/client/portfolio">
              {t("nav.portfolio")} <ChevronRight size={14} />
            </Link>
          </div>
        </section>
        )}

        {allocation.length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="display-h3">{copy.allocation}</h2>
              <p className="caption">{copy.allocationCaption}</p>
            </div>
          </div>
          <div className="panel-body allocation-body">
              <>
                <DonutChart
                  slices={allocation.map((slice) => ({ label: assetLabel(slice.label), value: slice.value, color: slice.color }))}
                  centerLabel="100%"
                  centerSub={formatMoney(summary.invested, "USD")}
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
          </div>
        </section>
        )}
      </div>
      )}

      {hasAccounts && (
      <>
      <div className="section-heading">
        <div>
          <h2 className="display-h2">{copy.accounts}</h2>
          <p className="caption">{copy.accountsCaption}</p>
        </div>
        <Link className="text-link" href="/client/accounts">{copy.viewAll}<ChevronRight size={14} /></Link>
      </div>
      <section className="panel table-panel">
        <DataTable
          columns={[
            { key: "account", label: copy.accounts, align: "left" },
            { key: "currency", label: copy.colCurrency },
            { key: "balance", label: copy.colBalance, align: "right" },
            { key: "available", label: copy.colAvailable, align: "right" },
            { key: "status", label: copy.colStatus }
          ]}
          rows={accounts.map((account) => ({
            account: (
              <>
                <span className="cell-primary">{account.maskedNumber}</span>
                <span className="cell-muted">{accountTypeLabel(account)}</span>
              </>
            ),
              currency: account.currency,
              balance: <span className="num strong">{formatMoney(account.balance, account.currency)}</span>,
              available: formatMoney(account.available, account.currency),
              status: (
                <Badge
                  variant={
                    client.accountsFrozen
                      ? "warning"
                      : account.status === "Active"
                        ? "positive"
                        : "default"
                  }
                >
                  {client.accountsFrozen
                    ? clientCopy.accounts.statusFrozen
                    : account.status === "Active"
                      ? clientCopy.accounts.statusActive
                      : clientCopy.accounts.statusRestricted}
                </Badge>
              )
            }))}
          />
      </section>
      </>
      )}

      {hasHoldings && (
      <>
      <div className="section-heading">
        <div>
          <h2 className="display-h2">{copy.holdings}</h2>
          <p className="caption">{copy.holdingsCaption}</p>
        </div>
        <Link className="text-link" href="/client/holdings">{copy.viewAll}<ChevronRight size={14} /></Link>
      </div>
      <section className="panel table-panel">
        <DataTable
          columns={[
            { key: "instrument", label: copy.colInstrument, align: "left" },
            { key: "assetClass", label: copy.colAssetClass },
            { key: "value", label: copy.colValue, align: "right" },
            { key: "weight", label: copy.colWeight, align: "right" },
            { key: "day", label: copy.colDay, align: "right" }
          ]}
          rows={visibleHoldings.map((holding) => ({
            instrument: (
              <>
                <span className="cell-primary">{holding.symbol}</span>
                <span className="cell-muted">{holding.name}</span>
              </>
            ),
              assetClass: t(ASSET_CLASS_KEYS[holding.assetClass] ?? "asset.cash"),
              value: (
                <>
                  <span className="strong">{formatMoney(holding.value, holding.currency)}</span>
                  {!isBase(holding.currency) && (
                    <span className="amount-base">≈ {formatMoney(holding.baseValue)}</span>
                  )}
                </>
              ),
              weight: (
                <>
                  <WeightBar value={holding.weight} max={28} />
                  <span>{holding.weight.toFixed(1)}%</span>
                </>
              ),
              day: (
                <span
                  className={`num ${holding.dayChangePct > 0 ? "positive" : holding.dayChangePct < 0 ? "negative" : ""}`}
                >
                  {formatPct(holding.dayChangePct)}
                </span>
              )
            }))}
          />
      </section>
      </>
      )}


      <div className="dashboard-grid client-lower">
        {hasActivity && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="display-h3">{copy.recent}</h2>
              <p className="caption">{copy.recentCaption}</p>
            </div>
            <Link className="text-link" href="/client/transactions">{copy.allActivity} <ChevronRight size={14} /></Link>
          </div>
          <ul className="activity-list">
              {transactions.slice(0, 5).map((tx) => (
                <li key={tx.id}>
                  <div className="activity-main">
                    <strong>{translateTransactionDescription(tx.description, locale)}</strong>
                    <small>
                      {formatDate(tx.occurredAt ?? tx.date, locale)} ·{" "}
                      <span className="activity-account">{tx.account} · </span>
                      {ledgerTypeLabel(tx.type, clientCopy.transactions)}
                    </small>
                  </div>
                  <span className={`activity-amount ${tx.amount >= 0 ? "positive" : ""}`}>
                    {formatMoney(tx.amount, tx.currency)}
                  </span>
                </li>
              ))}
            </ul>
        </section>
        )}

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="display-h3">{copy.mandateRisk}</h2>
              <p className="caption">{copy.mandateRiskCaption}</p>
            </div>
            <ShieldCheck size={17} className="muted-icon" />
          </div>
          <ul className="detail-list">
            <li>
              <span>{copy.riskProfile}</span>
              <strong>{client.riskAssessed ? client.riskProfile : t("shared.notAssessed")}</strong>
            </li>
            <li><span>{copy.baseCurrency}</span><strong>{client.baseCurrency}</strong></li>
            <li>
              <span>{copy.relationshipSince}</span>
              <strong>{relationshipLabel(client.relationshipSince, locale)}</strong>
            </li>
            <li><span>{copy.clientNumber}</span><strong>{client.clientNumber}</strong></li>
            <li>
              <span>{copy.supportAgent}</span>
              <span className="detail-agent-value">
                <strong className={client.supportAgentAssigned ? "" : "negative"}>
                  {client.supportAgentAssigned ? client.supportAgent : copy.supportAgentPending}
                </strong>
                <Link className="text-link" href="/client/messages">{t("support.contact")}</Link>
              </span>
            </li>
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

