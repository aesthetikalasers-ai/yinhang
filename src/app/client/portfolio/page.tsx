import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  ChevronRight,
  CircleAlert,
  Landmark,
  LineChart,
  PieChart,
  ShieldCheck,
  Wallet,
  type LucideIcon
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { DonutChart, WeightBar } from "@/components/charts";
import { PerformanceChart } from "@/components/portfolio/performance-chart";
import { ProductShelf } from "@/components/product-shelf";
import { instruments } from "@/lib/ledger/instruments";
import { fxAsOfIso, isBase } from "@/lib/client-data";
import { getClientDataset } from "@/lib/client-dataset";
import { formatDate, formatMoney, formatPct } from "@/lib/format";
import { getI18n, interpolate } from "@/lib/i18n";
import { bankingFor } from "@/lib/i18n/banking-copy";
import type { MessageKey } from "@/lib/i18n/messages/en";
import {
  buildPortfolioView,
  confirmedValuations,
  periodReturn,
  type PortfolioPhase
} from "@/lib/portfolio/derive";

const ASSET_CLASS_KEYS: Record<string, MessageKey> = {
  Equity: "asset.equity",
  "Fixed income": "asset.fixedIncome",
  Fund: "asset.fund",
  Commodity: "asset.commodity",
  Cash: "asset.cash"
};

const KYC_KEYS: Record<string, MessageKey> = {
  not_started: "portfolio.compliance.kyc.not_started",
  pending: "portfolio.compliance.kyc.pending",
  verified: "portfolio.compliance.kyc.verified",
  rejected: "portfolio.compliance.kyc.rejected"
};

function mandateLabel(mandate: string, t: (key: MessageKey) => string): string {
  const value = mandate.toLowerCase();
  if (value.includes("discretionary")) return t("mandate.discretionary");
  if (value.includes("advis")) return t("mandate.advisory");
  return t("mandate.notAssigned");
}

function tone(value: number): string {
  return value > 0 ? "positive" : value < 0 ? "negative" : "";
}

function Guidance({
  icon: Icon,
  title,
  copy,
  primary,
  secondary
}: {
  icon: LucideIcon;
  title: string;
  copy: string;
  primary: { href: string; label: string };
  secondary?: { href: string; label: string };
}) {
  return (
    <div className="module-empty portfolio-empty">
      <span className="empty-icon"><Icon size={18} aria-hidden="true" /></span>
      <p className="empty-title">{title}</p>
      <p className="empty-copy">{copy}</p>
      <div className="empty-actions">
        <Link className="row-action" href={primary.href}>{primary.label}</Link>
        {secondary && <Link className="row-action muted" href={secondary.href}>{secondary.label}</Link>}
      </div>
    </div>
  );
}

type PhaseContent = {
  icon: LucideIcon;
  title: string;
  copy: string;
  primary: { href: string; label: string };
  secondary?: { href: string; label: string };
};

function phaseContent(phase: PortfolioPhase, t: (key: MessageKey) => string): PhaseContent | null {
  switch (phase) {
    case "noAccount":
      return {
        icon: Wallet,
        title: t("portfolio.state.noAccount.title"),
        copy: t("portfolio.state.noAccount.body"),
        primary: { href: "/client/accounts", label: t("portfolio.state.noAccount.cta") }
      };
    case "awaitingFunding":
      return {
        icon: Landmark,
        title: t("portfolio.state.awaitingFunding.title"),
        copy: t("portfolio.state.awaitingFunding.body"),
        primary: { href: "/client/accounts", label: t("portfolio.state.awaitingFunding.cta") }
      };
    case "fundedNoPositions":
      return {
        icon: Briefcase,
        title: t("portfolio.state.noPositions.title"),
        copy: t("portfolio.state.noPositions.body"),
        primary: { href: "/client/holdings", label: t("portfolio.state.noPositions.cta") },
        secondary: { href: "/client/accounts", label: t("portfolio.state.noPositions.secondary") }
      };
    case "positionsNoValuation":
      return {
        icon: LineChart,
        title: t("portfolio.state.noValuation.title"),
        copy: t("portfolio.state.noValuation.body"),
        primary: { href: "/client/transactions", label: t("portfolio.state.noValuation.cta") },
        secondary: { href: "/client/holdings", label: t("portfolio.state.noValuation.secondary") }
      };
    case "valued":
      return null;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.portfolio") };
}

export default async function ClientPortfolioPage() {
  const [dataset, { locale, t }] = await Promise.all([getClientDataset(), getI18n()]);
  const { client, summary, transactions, valuationHistory } = dataset;
  const banking = bankingFor(locale);
  // The shelf's "Buy" links land on the ticket; when trading is frozen the ticket
  // refuses the order, so the shelf must not invite the client to try.
  const tradingBlocked = client.tradingFrozen
    ? interpolate(banking.holdings.tradingRestricted, {
        reason: client.restrictionReason ?? t("shared.notAvailable")
      })
    : null;
  const view = buildPortfolioView(dataset);
  const valuations = confirmedValuations(dataset);
  const ytd = periodReturn(valuations, "YTD");
  const state = phaseContent(view.phase, t);

  const currency = client.baseCurrency;
  const valuedOn = client.valuationAt ? formatDate(client.valuationAt, locale) : null;
  const fxOn = formatDate(fxAsOfIso, locale);
  // "Mandate not assigned · base currency USD · not yet valued" is a lot of
  // chrome for a fact the client cannot act on. Drop the mandate when it is
  // unset; the overview still carries the mandate field.
  const mandateAssigned = Boolean(summary.mandate?.trim()) &&
    !summary.mandate.toLowerCase().includes("not assigned");
  const subtitle = valuedOn
    ? interpolate(
        t(mandateAssigned ? "portfolio.subtitle" : "portfolio.subtitle.short"),
        {
          mandate: mandateLabel(summary.mandate, t),
          currency,
          date: valuedOn
        }
      )
    : interpolate(
        t(mandateAssigned ? "portfolio.subtitle.notValued" : "portfolio.subtitle.notValuedShort"),
        {
          mandate: mandateLabel(summary.mandate, t),
          currency
        }
      );

  const ytdValue = ytd?.portfolioPct ?? null;
  const benchmarkPct = ytd?.benchmarkPct ?? null;
  const excessPct = ytd?.excessPct ?? null;
  const hasMarketValue =
    view.phase === "fundedNoPositions" ||
    view.phase === "positionsNoValuation" ||
    view.phase === "valued";
  const incomeFoot = transactions.length === 0
    ? t("portfolio.kpi.income.none")
    : t("portfolio.kpi.income.unclassified");

  // Analytics describe the client's own positions. They are not gated on
  // verification or a dedicated support agent: those are bank-side steps the client cannot
  // complete, and hiding their own portfolio was a dead end.
  const showAnalytics = view.hasPositions || valuations.length > 0;

  return (
    <AppShell area="client">
      <Breadcrumb
        items={[
          { label: t("nav.overview"), href: "/client" },
          { label: t("portfolio.title") }
        ]}
      />
      <div className="page-heading">
        <div>
          <h1 className="page-title">{t("portfolio.title")}</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
      </div>

      {state && (
        <section className="panel portfolio-state" role="status">
          <span className="portfolio-state-icon"><state.icon size={18} aria-hidden="true" /></span>
          <div className="portfolio-state-body">
            <h2>{state.title}</h2>
            <p>{state.copy}</p>
            <div className="empty-actions">
              <Link className="row-action" href={state.primary.href}>{state.primary.label}</Link>
              {state.secondary && (
                <Link className="row-action muted" href={state.secondary.href}>{state.secondary.label}</Link>
              )}
            </div>
          </div>
        </section>
      )}

      {showAnalytics && (
        <>
      <section className="kpi-strip">
        <article className="panel kpi-card kpi-primary">
          <span className="kpi-label">{t("portfolio.kpi.value")}</span>
          <strong className={hasMarketValue ? "kpi-value" : "kpi-value unavailable"}>
            {hasMarketValue ? formatMoney(summary.invested, currency) : t("shared.notAvailable")}
          </strong>
          {view.hasPositions ? (
            <span className={`kpi-delta ${tone(view.dayChange)}`}>
              {view.dayChange >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
              {interpolate(t("portfolio.kpi.dayChange"), {
                amount: formatMoney(view.dayChange, currency),
                pct: formatPct(view.dayChangePct)
              })}
            </span>
          ) : (
            <span className="kpi-foot">{t("portfolio.kpi.dayChange.none")}</span>
          )}
          <span className="kpi-foot">
            {view.hasPositions
              ? interpolate(t("portfolio.kpi.value.footValued"), { currency })
              : t("portfolio.kpi.value.footEmpty")}
          </span>
        </article>

        <article className="panel kpi-card">
          <span className="kpi-label">{t("portfolio.kpi.ytd")}</span>
          <strong className={ytdValue === null ? "kpi-value unavailable" : "kpi-value"}>
            {ytdValue === null ? t("shared.notAvailable") : formatPct(ytdValue)}
          </strong>
          <span className="kpi-foot">
            {ytdValue === null ? t("portfolio.kpi.ytd.unavailable") : t("portfolio.kpi.ytd.foot")}
          </span>
        </article>

        <article className="panel kpi-card">
          <span className="kpi-label">{t("portfolio.kpi.excess")}</span>
          <strong className={excessPct === null ? "kpi-value unavailable" : "kpi-value"}>
            {excessPct === null ? t("shared.notAvailable") : formatPct(excessPct)}
          </strong>
          <span className="kpi-foot">
            {benchmarkPct === null
              ? t("portfolio.kpi.excess.unset")
              : interpolate(t("portfolio.kpi.excess.foot"), { pct: formatPct(benchmarkPct) })}
          </span>
        </article>

        <article className="panel kpi-card">
          <span className="kpi-label">{t("portfolio.kpi.income")}</span>
          <strong className="kpi-value unavailable">{t("shared.notAvailable")}</strong>
          <span className="kpi-foot">{incomeFoot}</span>
        </article>
      </section>


      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="display-h3">{t("portfolio.performance.title")}</h2>
            <p className="caption">
              {view.hasValuationHistory
                ? t("portfolio.kpi.ytd.foot")
                : t("portfolio.performance.caption.noData")}
            </p>
          </div>
        </div>
        <div className="panel-body">
          {view.hasValuationHistory ? (
            <PerformanceChart
              valuations={valuationHistory}
              locale={locale}
              portfolioLabel={t("portfolio.performance.legend.portfolio")}
              benchmarkLabel={t("portfolio.performance.legend.benchmark")}
              periodLabels={{
                "1M": t("portfolio.performance.period.1m"),
                "3M": t("portfolio.performance.period.3m"),
                "6M": t("portfolio.performance.period.6m"),
                YTD: t("portfolio.performance.period.ytd"),
                "1Y": t("portfolio.performance.period.1y"),
                ALL: t("portfolio.performance.period.all")
              }}
              hoverHint={t("portfolio.performance.hoverHint")}
            />
          ) : (
            <Guidance
              icon={LineChart}
              title={t("portfolio.performance.empty.title")}
              copy={t("portfolio.performance.empty.body")}
              primary={{ href: "/client/transactions", label: t("portfolio.performance.empty.cta") }}
              secondary={{ href: "/client/holdings", label: t("portfolio.performance.empty.secondary") }}
            />
          )}
          {!summary.benchmarkConfigured && (
            <p className="portfolio-note-line">{t("portfolio.performance.benchmarkUnset")}</p>
          )}
        </div>
      </section>


      <div className="dashboard-grid client-overview-grid" style={{ marginTop: 18 }}>
        <section className="panel allocation-panel">
          <div className="panel-head">
            <div>
              <h2 className="display-h3">{t("portfolio.allocation.title")}</h2>
              <p className="caption">{t("portfolio.allocation.caption")}</p>
            </div>
            <span className="panel-note">
              {t("portfolio.allocation.drift")} · {t("portfolio.allocation.driftUnset")}
            </span>
          </div>
          <div className="panel-body allocation-body">
            {view.allocationRows.length > 0 ? (
              <>
                <DonutChart
                  slices={view.allocationRows.map((row) => ({
                    label: `${t(ASSET_CLASS_KEYS[row.key] ?? "asset.cash")}`,
                    value: row.weight,
                    color: row.color
                  }))}
                  centerLabel="100%"
                  centerSub={formatMoney(summary.invested, currency, true)}
                  label={t("portfolio.allocation.title")}
                />
                <ul className="allocation-legend">
                  {view.allocationRows.map((row) => (
                    <li key={row.key}>
                      <span className="legend-dot" style={{ background: row.color }} />
                      <span className="legend-label">{t(ASSET_CLASS_KEYS[row.key] ?? "asset.cash")}</span>
                      <span className="legend-value">{row.weight.toFixed(1)}%</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <Guidance
                icon={PieChart}
                title={t("portfolio.allocation.empty.title")}
                copy={t("portfolio.allocation.empty.body")}
                primary={{ href: "/client/holdings", label: t("portfolio.allocation.empty.cta") }}
              />
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="display-h3">{t("portfolio.allocation.detail.title")}</h2>
              <p className="caption">{t("portfolio.allocation.detail.caption")}</p>
            </div>
          </div>
          <div className="panel-body">
            {view.allocationRows.length > 0 ? (
              <>
                <ul className="exposure-list">
                  {view.allocationRows.map((row) => (
                    <li key={row.key}>
                      <span className="exposure-label">{t(ASSET_CLASS_KEYS[row.key] ?? "asset.cash")}</span>
                      <div className="exposure-bar"><WeightBar value={row.weight} max={100} color={row.color} /></div>
                      <span className="exposure-share">{row.weight.toFixed(1)}%</span>
                      <span className="exposure-value">{formatMoney(row.amount, currency, true)}</span>
                    </li>
                  ))}
                </ul>
                <dl className="portfolio-cost-grid">
                  <div>
                    <dt>{t("portfolio.allocation.cost")}</dt>
                    <dd>{formatMoney(view.costBasisBase, currency)}</dd>
                  </div>
                  <div>
                    <dt>{t("portfolio.allocation.unrealised")}</dt>
                    <dd className={tone(view.unrealisedBase)}>{formatMoney(view.unrealisedBase, currency)}</dd>
                  </div>
                  <div>
                    <dt>{t("portfolio.allocation.unrealisedPct")}</dt>
                    <dd className={tone(view.unrealisedBase)}>
                      {view.unrealisedPct === null ? t("shared.notAvailable") : formatPct(view.unrealisedPct)}
                    </dd>
                  </div>
                </dl>
                <p className="portfolio-note-line">{t("portfolio.allocation.costNote")}</p>
              </>
            ) : (
              <Guidance
                icon={Briefcase}
                title={t("portfolio.allocation.empty.title")}
                copy={t("portfolio.allocation.empty.body")}
                primary={{ href: "/client/holdings", label: t("portfolio.allocation.empty.cta") }}
              />
            )}
          </div>
        </section>
      </div>


      <div className="section-heading">
        <div>
          <h2 className="display-h2">{t("portfolio.positions.title")}</h2>
          <p className="caption">
            {view.topHoldings.length > 0
              ? interpolate(t("portfolio.positions.caption"), { weight: `${view.topWeight.toFixed(1)}%` })
              : t("portfolio.positions.empty.body")}
          </p>
        </div>
        <Link className="text-link" href="/client/holdings">
          {t("portfolio.positions.all")}<ChevronRight size={14} />
        </Link>
      </div>

      <section className="panel table-panel">
        {view.topHoldings.length > 0 ? (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">{t("portfolio.positions.instrument")}</th>
                    <th scope="col">{t("portfolio.positions.assetClass")}</th>
                    <th scope="col" className="num">{t("portfolio.positions.value")}</th>
                    <th scope="col" className="num">{t("portfolio.positions.weight")}</th>
                    <th scope="col" className="num">{t("portfolio.positions.day")}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.topHoldings.map((holding) => (
                    <tr key={holding.symbol} className="data-row">
                      <td>
                        <Link
                          className="cell-primary cell-link"
                          href={`/client/holdings#position-${encodeURIComponent(holding.symbol)}`}
                        >
                          {holding.symbol}
                        </Link>
                        <span className="cell-muted">{holding.name}</span>
                      </td>
                      <td data-label={t("portfolio.positions.assetClass")}>
                        {t(ASSET_CLASS_KEYS[holding.assetClass] ?? "asset.cash")}
                      </td>
                      <td className="num strong" data-label={t("portfolio.positions.value")}>
                        {formatMoney(holding.value, holding.currency)}
                        {!isBase(holding.currency) && (
                          <span className="amount-base">≈ {formatMoney(holding.baseValue, currency)}</span>
                        )}
                      </td>
                      <td className="num" data-label={t("portfolio.positions.weight")}>
                        {holding.weight.toFixed(1)}%
                      </td>
                      <td
                        className={`num ${tone(holding.dayChangePct)}`}
                        data-label={t("portfolio.positions.day")}
                      >
                        {formatPct(holding.dayChangePct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="table-footer-note">
              <span>
                {interpolate(t("portfolio.positions.total"), {
                  weight: `${view.topWeight.toFixed(1)}%`,
                  value: formatMoney(summary.invested, currency, true)
                })}
              </span>
              <Link className="text-link" href="/client/transactions">
                {t("portfolio.positions.tradeLink")}<ChevronRight size={13} />
              </Link>
            </div>
          </>
        ) : (
          <Guidance
            icon={Briefcase}
            title={t("portfolio.positions.empty.title")}
            copy={t("portfolio.positions.empty.body")}
            primary={{ href: "/client/holdings", label: t("portfolio.positions.empty.cta") }}
            secondary={{ href: "/client/accounts", label: t("portfolio.positions.empty.secondary") }}
          />
        )}
      </section>


        </>
      )}


      {/* The analysis above explains what is held; the shelf says what else can be
          bought, so the page is not a dead end for a client holding nothing. */}
      <div style={{ marginTop: 18 }}>
        <ProductShelf
          products={instruments.map((item) => ({
            symbol: item.symbol,
            name: item.name,
            assetClass: item.assetClass,
            assetLabel: t(ASSET_CLASS_KEYS[item.assetClass] ?? "asset.cash"),
            currency: item.currency,
            price: item.price,
            dayChangePct: item.dayChangePct
          }))}
          labels={{
            title: banking.holdings.productsTitle,
            caption: banking.holdings.productsCaption,
            buy: banking.holdings.productsBuy,
            note: banking.holdings.productsNote,
            all: banking.holdings.all,
            asOf: interpolate(banking.holdings.asOf, { date: fxOn })
          }}
          buyDisabled={tradingBlocked}
          wide
        />
      </div>

      <div className="dashboard-grid client-overview-grid" style={{ marginTop: 18 }}>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="display-h3">{t("portfolio.compliance.title")}</h2>
              <p className="caption">{t("portfolio.compliance.caption")}</p>
            </div>
            <ShieldCheck size={17} className="muted-icon" />
          </div>
          <ul className="detail-list">
            <li>
              <span>{t("portfolio.compliance.supportAgent")}</span>
              <strong className={view.compliance.supportAgentAssigned ? "" : "negative"}>
                {view.compliance.supportAgentAssigned ? client.supportAgent : t("portfolio.compliance.unassigned")}
              </strong>
            </li>
            <li>
              <span>{t("portfolio.compliance.risk")}</span>
              <strong className={view.compliance.riskAssessed ? "" : "negative"}>
                {view.compliance.riskAssessed ? client.riskProfile : t("portfolio.compliance.notAssessed")}
              </strong>
            </li>
            <li>
              <span>{t("portfolio.compliance.kyc")}</span>
              <strong>{t(KYC_KEYS[view.compliance.kycStatus] ?? "portfolio.compliance.kyc.not_started")}</strong>
            </li>
          </ul>
          <div className="panel-body portfolio-compliance-notes">
            {!view.compliance.supportAgentAssigned && (
              <p className="portfolio-alert"><CircleAlert size={13} aria-hidden="true" /> {t("portfolio.compliance.supportAgentNotice")}</p>
            )}
            {!view.compliance.riskAssessed && (
              <p className="portfolio-alert"><CircleAlert size={13} aria-hidden="true" /> {t("portfolio.compliance.riskNotice")}</p>
            )}
            <Link className="text-link" href="/client/profile">
              {t("portfolio.compliance.manage")}<ChevronRight size={13} />
            </Link>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="display-h3">{t("portfolio.footer.title")}</h2>
              <p className="caption">
                {interpolate(t("portfolio.footer.asOf"), {
                  date: valuedOn ?? t("shared.notAvailable"),
                  fxDate: fxOn
                })}
              </p>
            </div>
          </div>
          <div className="panel-body portfolio-notes">
            <p>{interpolate(t("portfolio.footer.valuation"), { currency })}</p>
            <p>{t("portfolio.footer.performance")}</p>
            <div className="portfolio-related">
              <Link className="text-link" href="/client/accounts">{t("nav.accounts")}<ChevronRight size={13} /></Link>
              <Link className="text-link" href="/client/transactions">{t("nav.transactions")}<ChevronRight size={13} /></Link>
              <Link className="text-link" href="/client/profile">{t("nav.profile")}<ChevronRight size={13} /></Link>
              <Link className="text-link" href="/client/settings">{t("nav.settings")}<ChevronRight size={13} /></Link>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

