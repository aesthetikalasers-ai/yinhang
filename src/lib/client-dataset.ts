/**
 * Per-request client dataset.
 *
 * Pages read from here instead of importing module-level constants, so the
 * figures on screen always belong to the signed-in account. A client who has
 * just registered has no accounts, no positions and no history yet — every
 * aggregate is zero and every register is empty until the account is funded.
 */

import { redirect } from "next/navigation";
import { getClientSnapshot } from "@/lib/client-snapshot";
import { toSessionUser, type SessionUser } from "@/lib/auth/user";
import { toBase } from "@/lib/client-data";
import type { Account, Currency, Holding, MessageBody, Statement, Transaction } from "@/lib/client-data";
import type { Ledger, LedgerAccount, LedgerTransaction } from "@/lib/ledger/store";
import { instrumentBySymbol } from "@/lib/ledger/instruments";
import { getValuationHistory, type ValuationPoint } from "@/lib/portfolio/valuations";
import { getClientControls, type ClientControls } from "@/lib/client-controls/store";
import { hasActiveMfa } from "@/lib/mfa/store";

export type ClientProfile = {
  displayName: string;
  initials: string;
  clientNumber: string;
  email: string;
  mobile: string;
  segment: string;
  relationshipSince: string;
  riskProfile: string;
  baseCurrency: Currency;
  supportAgent: string;
  supportAgentInitials: string;
  valuationDate: string;
  lastLogin: string;
  lastLoginAt: string | null;
  /** ISO timestamp of the latest confirmed valuation, or null before the first one. */
  valuationAt: string | null;
  supportAgentAssigned: boolean;
  riskAssessed: boolean;
  kycStatus: "not_started" | "pending" | "verified" | "rejected";
  /**
   * True when a second factor is actually enrolled. Read from the MFA table, not
   * from the legacy operator checkbox, so the UI always states the real state.
   */
  mfaEnabled: boolean;
  preferredContact: "Secure message" | "Email" | "Phone";
  preferredLanguage: string;
  accountsFrozen: boolean;
  tradingFrozen: boolean;
  restrictionReason: string | null;
};

export type ClientDataset = {
  client: ClientProfile;
  summary: {
    totalWealth: number;
    totalWealthChange: number;
    totalWealthChangePct: number;
    totalWealthChangePeriod: string;
    invested: number;
    cash: number;
    deposits: number;
    portfolioDayChange: number;
    portfolioDayChangePct: number;
    ytdReturnPct: number;
    benchmarkYtdPct: number;
    oneYearReturnPct: number;
    mtdReturnPct: number;
    incomeYtd: number;
    unrealised: number;
    mandate: string;
    wealthTrend: number[];
    benchmarkTrend: number[];
    /** Cost basis of current positions, base currency. */
    costBasisBase: number;
    /** Market value less cost basis, base currency. */
    unrealisedBase: number;
    /** Unrealised gain/loss as a percentage of cost basis, null when no cost. */
    unrealisedPct: number | null;
    /** True when the ledger can separate dividend/coupon income from cash movements. */
    incomeClassified: boolean;
    /** Benchmark returns are only shown when a benchmark is actually configured. */
    benchmarkConfigured: boolean;
    /** Confirmed valuation dates available to the performance engine. */
    valuationCount: number;
  };
  accounts: Account[];
  holdings: Holding[];
  transactions: Transaction[];
  statements: Statement[];
  performanceSeries: { label: string; portfolio: number; benchmark: number; date?: string }[];
  allocation: { key: string; label: string; value: number; amount: number; color: string }[];
  /** Confirmed valuations only; never reconstructed from current positions. */
  valuationHistory: ValuationPoint[];
  documents: { id: string; name: string; category: string; addedOn: string; fileType: string; size: string }[];
  notifications: { id: string; title: string; category: string; receivedOn: string; receivedAt: string; read: boolean }[];
  messageThreads: { id: string; subject: string; participant: string; lastUpdate: string; unread: number; snippet: string }[];
  messageBodies: Record<string, MessageBody[]>;
  profileSections: { title: string; rows: string[][] }[];
  investedBase: number;
  assetsBase: number;
  liabilitiesBase: number;
};

const KYC_LABELS: Record<string, string> = {
  not_started: "Not started",
  pending: "Pending review",
  verified: "Verified",
  rejected: "Rejected"
};

/** Presentation metadata for the allocation donut, keyed by asset class. */
const ASSET_CLASS_META_LABELS = [
  { key: "Equity", label: "Equities", color: "#1f4938" },
  { key: "Fixed income", label: "Fixed income", color: "#3c6f57" },
  { key: "Fund", label: "Funds", color: "#7fa58d" },
  { key: "Commodity", label: "Commodities", color: "#b69a62" },
  { key: "Cash", label: "Cash", color: "#c9d5c9" }
] as const;

function emptyDataset(user: SessionUser, controls: ClientControls, mfaEnabled = false): ClientDataset {
  const agentName = user.supportAgent?.trim() ?? "";
  const supportAgentLabel = agentName || "Not assigned";
  const supportAgentInitials = agentName
    ? agentName
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => (agentName.includes(" ") ? part[0] : part.slice(0, 2)))
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "—";

  const client: ClientProfile = {
    displayName: user.displayName,
    initials: user.initials,
    clientNumber: user.clientNumber,
    email: user.email,
    mobile: user.mobile ?? "",
    segment: controls.segment,
    relationshipSince: user.relationshipSince,
    riskProfile: user.riskProfile?.trim() ? user.riskProfile : "Not assessed",
    baseCurrency: "USD",
    supportAgent: supportAgentLabel,
    supportAgentInitials,
    valuationDate: "Not yet valued",
    lastLogin: user.lastLogin,
    lastLoginAt: user.lastLoginAt,
    valuationAt: null,
    supportAgentAssigned: Boolean(user.supportAgent?.trim()),
    riskAssessed: Boolean(user.riskProfile?.trim()),
    kycStatus: user.kycStatus,
    mfaEnabled,
    preferredContact: controls.preferredContact,
    preferredLanguage: user.preferredLanguage,
    accountsFrozen: controls.accountsFrozen,
    tradingFrozen: controls.tradingFrozen,
    restrictionReason: controls.restrictionReason
  };

  return {
    client,
    summary: {
      totalWealth: 0,
      totalWealthChange: 0,
      totalWealthChangePct: 0,
      totalWealthChangePeriod: "—",
      invested: 0,
      cash: 0,
      deposits: 0,
      portfolioDayChange: 0,
      portfolioDayChangePct: 0,
      ytdReturnPct: 0,
      benchmarkYtdPct: 0,
      oneYearReturnPct: 0,
      mtdReturnPct: 0,
      incomeYtd: 0,
      unrealised: 0,
      mandate: "Not assigned",
      wealthTrend: [],
      benchmarkTrend: [],
      costBasisBase: 0,
      unrealisedBase: 0,
      unrealisedPct: null,
      incomeClassified: false,
      benchmarkConfigured: false,
      valuationCount: 0
    },
    accounts: [],
    holdings: [],
    transactions: [],
    statements: [],
    performanceSeries: [],
    allocation: [],
    valuationHistory: [],
    documents: [],
    notifications: [],
    messageThreads: [],
    messageBodies: {},
    profileSections: [
      {
        title: "Identity",
        rows: [
          ["Full name", user.displayName],
          ["Date of birth", user.dateOfBirth ?? "Not provided"],
          ["Nationality", user.nationality ?? "Not provided"],
          ["Country of residence", user.countryOfResidence ?? "Not provided"]
        ]
      },
      {
        title: "Contact",
        rows: [
          ["Email", user.email],
          ["Mobile", user.mobile ?? "Not provided"],
          ["Preferred language", user.preferredLanguage],
          ["Preferred contact", controls.preferredContact]
        ]
      },
      {
        title: "Relationship",
        rows: [
          ["Client number", user.clientNumber],
          ["Relationship since", user.relationshipSince],
          ["Support agent", supportAgentLabel],
          ["Service tier", client.segment]
        ]
      },
      {
        title: "Compliance",
        rows: [
          ["KYC status", KYC_LABELS[user.kycStatus] ?? "Not started"],
          ["KYC review due", "—"],
          ["Risk profile", client.riskProfile],
          ["Source of funds", "Provided on request"]
        ]
      }
    ],
    investedBase: 0,
    assetsBase: 0,
    liabilitiesBase: 0
  };
}

const shortDate = (value: string | Date = new Date()) =>
  new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Balance path for one account, oldest movement first. Only settled movements
 * are included: a pending or cancelled transfer never changed the balance, and
 * showing it would make the chart disagree with the register.
 */
function accountTrend(account: LedgerAccount, transactions: LedgerTransaction[]): number[] {
  const movements = transactions
    .filter((tx) => tx.account === account.maskedNumber && tx.status === "Settled")
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));

  if (movements.length === 0) return [account.balance, account.balance];

  let running = 0;
  const points = movements.map((tx) => {
    running = round2(running + tx.amount);
    return running;
  });

  return points.length >= 2 ? points : [0, points[0]];
}

/**
 * Turn the client's own ledger into the view model the pages consume.
 * Every total is translated into the base currency before aggregation.
 */
function buildDataset(
  user: SessionUser,
  ledger: Ledger,
  valuations: ValuationPoint[],
  controls: ClientControls,
  mfaEnabled = false
): ClientDataset {
  const base = emptyDataset(user, controls, mfaEnabled);
  if (ledger.accounts.length === 0) return { ...base, valuationHistory: valuations };

  const accounts: Account[] = ledger.accounts.map((item) => ({
    id: item.id,
    maskedNumber: item.maskedNumber,
    name: item.name,
    type: item.type,
    currency: item.currency,
    status: "Active",
    balance: item.balance,
    available: item.available,
    openedOn: item.openedOn,
    trend: accountTrend(item, ledger.transactions)
  }));

  const transactions: Transaction[] = [...ledger.transactions]
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .map((tx) => ({
      id: tx.id,
      occurredAt: tx.occurredAt,
      date: tx.date,
      description: tx.description,
      type: tx.type,
      account: tx.account,
      amount: tx.amount,
      currency: tx.currency,
      status: tx.status
    }));

  const assetsBase = accounts
    .filter((account) => account.balance >= 0)
    .reduce((sum, account) => sum + toBase(account.balance, account.currency), 0);

  const liabilitiesBase = accounts
    .filter((account) => account.balance < 0)
    .reduce((sum, account) => sum + toBase(account.balance, account.currency), 0);

  const cash = accounts
    .filter((account) => account.type === "Current")
    .reduce((sum, account) => sum + toBase(account.available, account.currency), 0);

  const deposits = accounts
    .filter((account) => account.type === "Deposit")
    .reduce((sum, account) => sum + toBase(account.balance, account.currency), 0);

  // Cumulative net contributions in base currency; starts at zero so the
  // first movement is visible as a step rather than as the baseline. Cancelled
  // and pending instructions are excluded: they have not moved any money.
  const ordered = [...ledger.transactions]
    .filter((tx) => tx.status === "Settled")
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  let running = 0;
  const wealthTrend = [0, ...ordered.map((tx) => (running = round2(running + toBase(tx.amount, tx.currency))))];

  const change = wealthTrend[wealthTrend.length - 1] - wealthTrend[0];

  // Positions are marked to the indicative catalogue price at render time.
  const marked = ledger.holdings
    .map((position) => {
      const instrument = instrumentBySymbol(position.symbol);
      if (!instrument) return null;
      const value = round2(position.quantity * instrument.price);
      // A missing average cost falls back to the reference price, so the
      // position reports zero unrealised gain instead of an invented profit.
      const averageCost = position.averageCost > 0 ? position.averageCost : instrument.price;
      const costValue = round2(position.quantity * averageCost);
      return {
        symbol: instrument.symbol,
        name: instrument.name,
        assetClass: instrument.assetClass,
        quantity: position.quantity,
        price: instrument.price,
        value,
        baseValue: toBase(value, instrument.currency),
        weight: 0,
        dayChangePct: instrument.dayChangePct,
        currency: instrument.currency,
        averageCost,
        costBase: toBase(costValue, instrument.currency)
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const investedBase = marked.reduce((sum, item) => sum + item.baseValue, 0);
  const costBasisBase = marked.reduce((sum, item) => sum + item.costBase, 0);
  const unrealisedBase = investedBase - costBasisBase;
  const unrealisedPct = costBasisBase > 0 ? (unrealisedBase / costBasisBase) * 100 : null;

  const holdings: Holding[] = marked.map((item) => ({
    ...item,
    weight: investedBase > 0 ? (item.baseValue / investedBase) * 100 : 0
  }));

  const allocation = ASSET_CLASS_META_LABELS.map(({ key, label, color }) => {
    const amount = holdings
      .filter((item) => item.assetClass === key)
      .reduce((sum, item) => sum + item.baseValue, 0);
    return { key, label, value: investedBase > 0 ? (amount / investedBase) * 100 : 0, amount, color };
  })
    .filter((slice) => slice.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const portfolioDayChange = holdings.reduce(
    (sum, item) => sum + item.baseValue * (item.dayChangePct / 100),
    0
  );

  const latestValuation = valuations.length > 0 ? valuations[valuations.length - 1] : null;

  return {
    ...base,
    client: {
      ...base.client,
      valuationAt: latestValuation?.asOf ?? null,
      valuationDate: latestValuation ? shortDate(latestValuation.asOf) : "Not yet valued"
    },
    accounts,
    transactions,
    holdings,
    allocation,
    valuationHistory: valuations,
    summary: {
      ...base.summary,
      totalWealth: assetsBase + liabilitiesBase + investedBase,
      invested: investedBase,
      cash,
      deposits,
      portfolioDayChange,
      portfolioDayChangePct: investedBase > 0 ? (portfolioDayChange / investedBase) * 100 : 0,
      totalWealthChange: change,
      totalWealthChangePct: wealthTrend[0] > 0 ? (change / wealthTrend[0]) * 100 : 0,
      totalWealthChangePeriod: ordered.length > 0 ? "net contributions" : "this month",
      wealthTrend,
      costBasisBase,
      unrealisedBase,
      unrealisedPct,
      incomeClassified: false,
      benchmarkConfigured: valuations.some((point) => point.benchmarkCumulativePct !== null),
      valuationCount: valuations.length
    },
    investedBase,
    assetsBase,
    liabilitiesBase
  };
}

/** Resolve the dataset for the signed-in account, or send the visitor to sign in. */
export async function getClientDataset(): Promise<ClientDataset> {
  const snapshot = await getClientSnapshot();
  if (!snapshot) redirect("/");

  // Two independent reads; issuing them together saves a round trip on a
  // hosted database, where each one is tens of milliseconds.
  const [valuations, controls, mfaEnabled] = await Promise.all([
    getValuationHistory(snapshot.user.id),
    getClientControls(snapshot.user.id),
    // The legacy operator checkbox is ignored: this reads the enrolled factor.
    hasActiveMfa(snapshot.user.id).catch(() => false)
  ]);
  return buildDataset(toSessionUser(snapshot.user), snapshot.ledger, valuations, controls, mfaEnabled);
}