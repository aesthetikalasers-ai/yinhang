import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { AccountActions } from "@/components/account-actions";
import { WeightBar } from "@/components/charts";
import { getSessionUser } from "@/lib/auth/user";
import { fxAsOfIso, isBase, toBase, type Currency } from "@/lib/client-data";
import { getClientDataset } from "@/lib/client-dataset";
import { formatDate, formatMoney, formatPct } from "@/lib/format";
import { getI18n, interpolate } from "@/lib/i18n";
import { bankingFor } from "@/lib/i18n/banking-copy";
import { clientFor } from "@/lib/i18n/client-copy";
import { listClientTransferRequests } from "@/lib/transfers/store";
import { listBeneficiaries } from "@/lib/beneficiaries/store";
import { beneficiaryCopyFor } from "@/lib/i18n/beneficiary-copy";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.accounts") };
}

export default async function ClientAccountsPage({
  searchParams
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  const { ok } = await searchParams;
  const [{ accounts, transactions, summary, client, liabilitiesBase }, { locale, t }] =
    await Promise.all([getClientDataset(), getI18n()]);
  const copy = clientFor(locale).accounts;
  const bankCopy = bankingFor(locale);
  // A cash-only client has nothing to read in a 0.00 liabilities or invested
  // card. Keep the two meaningful figures and drop the empty ones.
  const showLiabilities = liabilitiesBase > 0;
  const showInvested = summary.invested > 0;
  const kpiCount = 2 + (showLiabilities ? 1 : 0) + (showInvested ? 1 : 0);
  const user = await getSessionUser();
  if (!user) redirect("/");

  // Only saved payees can receive an instruction: the address book is the list
  // the picker offers, so nothing is listed until the client saves one.
  const [allTransfers, beneficiaries] = await Promise.all([
    listClientTransferRequests(user.id),
    listBeneficiaries(user.id)
  ]);
  const pendingTransfers = allTransfers.filter((request) => request.status === "PENDING");
  const restrictionReason = client.accountsFrozen
    ? interpolate(bankCopy.holdings.accountsRestricted, { reason: client.restrictionReason ?? t("shared.notAvailable") })
    : null;

  const primary = accounts.find((item) => item.type === "Current") ?? accounts[0] ?? null;
  const awaitingFunding = Boolean(primary) && transactions.length === 0;

  // When funds are frozen the account row stays ACTIVE in the database, but the
  // client cannot move a cent, so reporting "Active" next to a "Funds are frozen"
  // strip reads like a bug. The badge follows the restriction.
  const statusFor = (accountStatus: string) =>
    client.accountsFrozen
      ? { label: copy.statusFrozen, className: "status-pending" }
      : accountStatus === "Active"
        ? { label: copy.statusActive, className: "status-active" }
        : { label: copy.statusRestricted, className: "status-pending" };

  const typeLabel = (type: string) =>
    type === "Current" ? copy.typeCurrent
      : type === "Investment" ? copy.typeInvestment
        : type === "Deposit" ? copy.typeDeposit
          : copy.typeCredit;

  const accountName = (name: string, type: string) =>
    locale === "en"
      ? name
      : type === "Current" ? copy.nameCurrent
        : type === "Deposit" ? copy.nameDeposit
          : type === "Investment" ? copy.nameInvestment
            : copy.nameCredit;

  const accountOpened = (value: string) => {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : formatDate(parsed, locale);
  };

  const byCurrency = Array.from(
    accounts.reduce((map, account) => {
      const base = Math.abs(toBase(account.balance, account.currency));
      map.set(account.currency, (map.get(account.currency) ?? 0) + base);
      return map;
    }, new Map<Currency, number>())
  ).sort((a, b) => b[1] - a[1]);
  const currencyTotal = byCurrency.reduce((sum, [, value]) => sum + value, 0);

  const heldForTransfers = pendingTransfers.reduce(
    (sum, request) => sum + toBase(request.amount, request.currency as Currency),
    0
  );
  const spendable = summary.cash - heldForTransfers;
  const liquidityTotal = spendable + heldForTransfers || 1;
  const fxDate = formatDate(fxAsOfIso, locale);

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: t("nav.overview"), href: "/client" }, { label: copy.title }]} />
      {ok === "transfer" && (
        <p className="form-success" role="status">{copy.transferSubmitted}</p>
      )}

      <div className="page-heading">
        <div>
          <h1 className="page-title">{copy.title}</h1>
        </div>
      </div>

      {primary && (
        <section className="panel account-hero">
          <div className="account-hero-top">
            <span className="account-hero-label">{copy.yourAccount}</span>
            <span className="account-hero-number">{primary.maskedNumber} · {primary.currency}</span>
          </div>
          {awaitingFunding ? (
            <>
              <strong className="account-hero-balance">{copy.awaitingFunding}</strong>
              <span className="account-hero-caption">{copy.awaitingFundingNote}</span>
            </>
          ) : (
            <>
              <strong className="account-hero-balance">{formatMoney(primary.available, primary.currency)}</strong>
              <span className="account-hero-caption">
                {client.accountsFrozen ? copy.frozenBalanceNote : copy.availableToUse}
              </span>
            </>
          )}
          <dl className="account-hero-meta">
            <div><dt>{copy.bookBalance}</dt><dd>{formatMoney(primary.balance, primary.currency)}</dd></div>
            <div><dt>{copy.opened}</dt><dd>{accountOpened(primary.openedOn)}</dd></div>
            <div><dt>{copy.status}</dt><dd>{statusFor(primary.status).label}</dd></div>
          </dl>
        </section>
      )}

      <section className={`kpi-strip kpi-strip-count-${kpiCount}`}>
        <article className="panel kpi-card kpi-primary">
          <span className="kpi-label">{copy.totalAssets}</span>
          {/* Total wealth, not just account balances: the overview states the same
              figure, and a client holding 204K of securities must not read 173K
              here. `assetsBase` excludes invested value by design. */}
          <strong className="kpi-value">{formatMoney(summary.totalWealth)}</strong>
          {awaitingFunding ? (
            <span className="kpi-foot">{copy.awaitingFundingNote}</span>
          ) : (
            <span className={`kpi-delta ${summary.totalWealthChange >= 0 ? "positive" : "negative"}`}>
              {summary.totalWealthChange >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
              {interpolate(
                summary.totalWealthChangePct === 0 ? copy.monthChangeAmount : copy.monthChange,
                {
                  amount: formatMoney(summary.totalWealthChange, client.baseCurrency, true),
                  pct: formatPct(summary.totalWealthChangePct)
                }
              )}
            </span>
          )}
        </article>
        {showLiabilities && (
          <article className="panel kpi-card">
            <span className="kpi-label">{copy.liabilities}</span>
            <strong className="kpi-value negative">{formatMoney(liabilitiesBase)}</strong>
            <span className="kpi-foot">{copy.securedCollateral}</span>
          </article>
        )}
        {showInvested && (
          <article className="panel kpi-card">
            <span className="kpi-label">{copy.invested}</span>
            <strong className="kpi-value">{formatMoney(summary.invested, "USD")}</strong>
            <span className="kpi-foot">{copy.wealthAccount}</span>
          </article>
        )}
        <article className="panel kpi-card">
          <span className="kpi-label">{copy.availableCash}</span>
          <strong className="kpi-value">{formatMoney(summary.cash, "USD")}</strong>
          <span className="kpi-foot">
            {client.accountsFrozen ? copy.frozenBalanceNote : copy.immediatelyAvailable}
          </span>
        </article>
      </section>

      {/* The instruction is the tallest block on this page and the two readings
          beside it are short. They stack in the narrow column — services left,
          currency mix and liquidity right — so neither column ends in a band of
          empty space the way the old equal-row grid did. */}
      <div className="accounts-workbench">
        <div id="transfer">
          <AccountActions
            accounts={accounts.map((account) => ({
              id: account.id,
              label: `${accountName(account.name, account.type)} ${account.maskedNumber}`,
              currency: account.currency,
              available: account.available
            }))}
            disabledReason={restrictionReason}
            labels={copy}
            beneficiaryLabels={beneficiaryCopyFor(locale).transfer}
            beneficiaries={beneficiaries.map((beneficiary) => ({
              id: beneficiary.id,
              name: beneficiary.name,
              clientNumber: beneficiary.clientNumber,
              state: beneficiary.state
            }))}
            awaitingFunding={awaitingFunding}
          />
        </div>

        <div className="accounts-side">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="display-h3">{copy.currencyExposure}</h2>
                <p className="caption">{copy.currencyExposureCaption}</p>
              </div>
              <span className="panel-note">{client.baseCurrency}</span>
            </div>
            <div className="panel-body">
              {byCurrency.length === 0 ? (
                <p className="panel-empty-note">{copy.noBalances}</p>
              ) : (
                <ul className="exposure-list">
                  {byCurrency.map(([currency, value]) => {
                    const share = currencyTotal > 0 ? (value / currencyTotal) * 100 : 0;
                    return (
                      <li key={currency}>
                        <span className="exposure-label">{currency}</span>
                        <div className="exposure-bar">
                          <WeightBar value={share} max={100} color={isBase(currency) ? "#1f4938" : "#7fa58d"} />
                        </div>
                        <span className="exposure-share">{share.toFixed(1)}%</span>
                        <span className="exposure-value">{formatMoney(value, client.baseCurrency, true)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="display-h3">{copy.liquidity}</h2>
                <p className="caption">{copy.liquidityCaption}</p>
              </div>
            </div>
            <div className="panel-body">
              {currencyTotal === 0 ? (
                <p className="panel-empty-note">{copy.noBalances}</p>
              ) : (
                <>
                  <ul className="detail-list">
                    <li>
                      <span>{client.accountsFrozen ? copy.statusFrozen : copy.spendable}</span>
                      <strong>{formatMoney(spendable, client.baseCurrency)}</strong>
                    </li>
                    <li>
                      <span>{copy.held}</span>
                      <strong className={heldForTransfers > 0 ? "negative" : ""}>
                        {formatMoney(heldForTransfers, client.baseCurrency)}
                      </strong>
                    </li>
                    <li>
                      <span>{copy.ratio}</span>
                      <strong>{((spendable / liquidityTotal) * 100).toFixed(1)}%</strong>
                    </li>
                  </ul>
                  <p className="portfolio-note-line">{copy.liquidityNote}</p>
                </>
              )}
            </div>
          </section>
        </div>
      </div>

      {pendingTransfers.length > 0 && (
        <section className="panel table-panel">
          <div className="panel-head">
            <div>
              <h2 className="display-h3">{copy.pendingTransfers}</h2>
              <p className="caption">{copy.pendingTransfersNote}</p>
            </div>
            <span className="panel-note">
              {interpolate(copy.awaitingApproval, { count: pendingTransfers.length })}
            </span>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">{copy.requested}</th>
                  <th scope="col">{copy.from}</th>
                  <th scope="col">{copy.to}</th>
                  <th scope="col" className="num">{copy.amount}</th>
                  <th scope="col">{copy.reference}</th>
                  <th scope="col">{copy.status}</th>
                </tr>
              </thead>
              <tbody>
                {pendingTransfers.map((request) => (
                  <tr key={request.id} className="data-row">
                    <td>{formatDate(request.requestedAt, locale)}</td>
                    <td data-label={copy.from}>{request.fromAccountMasked}</td>
                    <td data-label={copy.to}>{request.toClientNumber} · {request.toAccountMasked}</td>
                    <td className="num strong" data-label={copy.amount}>
                      {formatMoney(request.amount, request.currency)}
                    </td>
                    <td data-label={copy.reference}>{request.reference || "—"}</td>
                    <td data-label={copy.status}>
                      <span className="status-badge status-pending">{copy.pendingApproval}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* No card per account here. The hero states the balance, the register below
          lists every account with its currency and status, and a card row in
          between them printed the same two figures a third time. */}

      <div className="section-heading">
        <div>
          <h2 className="display-h2">{copy.register}</h2>
          <p className="caption">{copy.registerCaption}</p>
        </div>
      </div>
      <section className="panel table-panel">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{copy.account}</th>
                <th scope="col">{copy.type}</th>
                <th scope="col">{copy.currency}</th>
                <th scope="col" className="num">{copy.bookBalance}</th>
                <th scope="col" className="num">{copy.available}</th>
                <th scope="col">{copy.opened}</th>
                <th scope="col">{copy.status}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.id} className="data-row">
                  <td>
                    <span className="cell-primary">{account.maskedNumber}</span>
                    <span className="cell-muted">{accountName(account.name, account.type)}</span>
                  </td>
                  <td data-label={copy.type}>{typeLabel(account.type)}</td>
                  <td data-label={copy.currency}>{account.currency}</td>
                  <td className={`num strong ${account.balance < 0 ? "negative" : ""}`} data-label={copy.bookBalance}>
                    {formatMoney(account.balance, account.currency)}
                    {!isBase(account.currency) && (
                      <span className="amount-base">≈ {formatMoney(toBase(account.balance, account.currency))}</span>
                    )}
                  </td>
                  <td className="num" data-label={copy.available}>
                    {formatMoney(account.available, account.currency)}
                    {!isBase(account.currency) && (
                      <span className="amount-base">≈ {formatMoney(toBase(account.available, account.currency))}</span>
                    )}
                  </td>
                  <td data-label={copy.opened}>{accountOpened(account.openedOn)}</td>
                  <td>
                    <span className={`status-badge ${statusFor(account.status).className}`}>
                      {statusFor(account.status).label}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="footnote">
        {interpolate(copy.footnote, { currency: client.baseCurrency, date: fxDate })}
      </p>
    </AppShell>
  );
}

