/**
 * Reference dataset that populates the client interface.
 * All values are synthetic and are not connected to any ledger, custodian or market feed.
 *
 * Multi-currency rule
 * -------------------
 * Every account, position and transaction is stored in its own native currency.
 * Any figure that aggregates across instruments must go through `toBase()` first.
 * Raw amounts in different currencies are never summed directly.
 */

export type Currency = "USD" | "EUR" | "CHF" | "GBP";

/**
 * Indicative mid rates as at `fxAsOf`, expressed as: 1 unit of currency = N USD.
 * Deliberately static — this application has no market data feed.
 */
export const fxRates: Record<Currency, number> = {
  USD: 1,
  EUR: 1.0865,
  CHF: 1.1298,
  GBP: 1.2734
};

export const fxAsOf = new Date().toLocaleDateString("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric"
});
export const fxAsOfIso = new Date().toISOString();
export const baseCurrency: Currency = "USD";

/** Translate a native-currency amount into the client's base currency (USD). */
export function toBase(value: number, currency: Currency): number {
  return value * fxRates[currency];
}

/** True when no translation is needed, so the UI can suppress an "≈ USD" line. */
export function isBase(currency: Currency): boolean {
  return currency === baseCurrency;
}

export type Account = {
  id: string;
  maskedNumber: string;
  name: string;
  type: "Current" | "Investment" | "Deposit" | "Credit";
  currency: Currency;
  status: "Active" | "Restricted";
  balance: number;
  available: number;
  openedOn: string;
  trend: number[];
};

export type Holding = {
  symbol: string;
  name: string;
  assetClass: "Equity" | "Fund" | "Fixed income" | "Commodity" | "Cash";
  quantity: number;
  price: number;
  /** Market value in the instrument's own currency. */
  value: number;
  /** Market value translated into the base currency (USD). */
  baseValue: number;
  /** Share of the investable portfolio, derived from `baseValue`. */
  weight: number;
  dayChangePct: number;
  currency: Currency;
  /** Average cost per unit in the instrument currency, when the ledger holds one. */
  averageCost?: number;
  /** Cost basis translated into the base currency. */
  costBase?: number;
};

export type Transaction = {
  id: string;
  /**
   * ISO timestamp of the movement, used for sorting and for locale-aware
   * formatting. `date` is the pre-rendered label kept for older callers.
   */
  occurredAt?: string;
  date: string;
  description: string;
  type: "Buy" | "Sell" | "Dividend" | "Coupon" | "Fee" | "Transfer" | "Deposit" | "Withdrawal";
  account: string;
  amount: number;
  currency: Currency;
  status: "Settled" | "Pending" | "Cancelled";
};

  const today = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });

export const client = {
  displayName: "Jonathan Chen",
  initials: "JC",
  clientNumber: "PB-2041-8890",
  email: "j.chen@example-mail.com",
  mobile: "+65 8123 4567",
  segment: "Private Client",
  relationshipSince: "March 2019",
  riskProfile: "Balanced · 4 of 7",
  baseCurrency: "USD" as Currency,
  supportAgent: "Elena Marchetti",
  supportAgentInitials: "EM",
  valuationDate: today,
  lastLogin: "Current session"
};

/**
 * Positions are recorded in the instrument's own currency. `baseValue` is the USD
 * translation and `weight` is derived from it, so the position register, the asset
 * allocation and the portfolio total can never drift apart.
 */
const holdingsRaw: Omit<Holding, "baseValue" | "weight">[] = [
  { symbol: "AAPL", name: "Apple Inc.", assetClass: "Equity", quantity: 8_450, price: 214.32, value: 1_811_004.0, dayChangePct: 0.62, currency: "USD" },
  { symbol: "MSFT", name: "Microsoft Corp.", assetClass: "Equity", quantity: 3_120, price: 421.88, value: 1_316_265.6, dayChangePct: -0.31, currency: "USD" },
  { symbol: "VOO", name: "Vanguard S&P 500 ETF", assetClass: "Fund", quantity: 2_940, price: 512.44, value: 1_506_573.6, dayChangePct: 0.24, currency: "USD" },
  { symbol: "UST 4.25 32", name: "US Treasury 4.25% 2032", assetClass: "Fixed income", quantity: 2_500_000, price: 98.62, value: 2_465_500.0, dayChangePct: 0.08, currency: "USD" },
  { symbol: "NESN", name: "Nestlé S.A.", assetClass: "Equity", quantity: 6_800, price: 88.42, value: 601_256.0, dayChangePct: -0.74, currency: "CHF" },
  { symbol: "GLD", name: "SPDR Gold Shares", assetClass: "Commodity", quantity: 4_150, price: 246.18, value: 1_021_647.0, dayChangePct: 1.05, currency: "USD" },
  { symbol: "CASH", name: "Cash and cash equivalents", assetClass: "Cash", quantity: 1, price: 1_118_609.0, value: 1_118_609.0, dayChangePct: 0, currency: "USD" }
];

/** Investable portfolio in base currency — the single source of truth for portfolio totals. */
export const investedBase = holdingsRaw.reduce((sum, h) => sum + toBase(h.value, h.currency), 0);

export const holdings: Holding[] = holdingsRaw.map((h) => {
  const baseValue = toBase(h.value, h.currency);
  return { ...h, baseValue, weight: (baseValue / investedBase) * 100 };
});

/** Cumulative return from 31 December 2024, rebased to zero in January. */
export const performanceSeries = [
  { label: "Jan", portfolio: 0.4, benchmark: 0.3 },
  { label: "Feb", portfolio: 1.8, benchmark: 1.5 },
  { label: "Mar", portfolio: 1.2, benchmark: 1.0 },
  { label: "Apr", portfolio: 3.3, benchmark: 2.9 },
  { label: "May", portfolio: 4.0, benchmark: 3.5 },
  { label: "Jun", portfolio: 3.6, benchmark: 3.1 },
  { label: "Jul", portfolio: 5.1, benchmark: 4.5 },
  { label: "Aug", portfolio: 6.2, benchmark: 5.5 },
  { label: "Sep", portfolio: 5.9, benchmark: 5.3 },
  { label: "Oct", portfolio: 7.2, benchmark: 6.6 },
  { label: "Nov", portfolio: 8.42, benchmark: 8.1 }
];

/** The final observation drives every "year to date" figure in the interface. */
const latestPerformance = performanceSeries[performanceSeries.length - 1];

export const accounts: Account[] = [
  { id: "acc-1", maskedNumber: "MHZB-1024-4417", name: "Private Current Account", type: "Current", currency: "USD", status: "Active", balance: 1_284_650.0, available: 1_268_410.0, openedOn: "12 Mar 2019", trend: [1.12, 1.15, 1.19, 1.16, 1.21, 1.24, 1.28] },
  // Balance is pinned to the translated holdings total so the portfolio and the
  // account register always agree. Available is the cash sleeve inside the account.
  { id: "acc-2", maskedNumber: "MHZB-5891-8830", name: "Wealth Management Account", type: "Investment", currency: "USD", status: "Active", balance: investedBase, available: 1_118_609.0, openedOn: "08 Jun 2019", trend: [8.7, 9.0, 9.18, 9.32, 9.45, 9.62, 9.92] },
  { id: "acc-3", maskedNumber: "MHZB-0372-2295", name: "Multi-Currency Deposit", type: "Deposit", currency: "EUR", status: "Active", balance: 1_588_000.0, available: 1_588_000.0, openedOn: "21 Jan 2023", trend: [1.42, 1.44, 1.47, 1.5, 1.53, 1.56, 1.59] },
  { id: "acc-4", maskedNumber: "MHZB-7745-6612", name: "Secured Credit Facility", type: "Credit", currency: "CHF", status: "Restricted", balance: -420_000.0, available: 1_280_000.0, openedOn: "03 Nov 2024", trend: [-0.62, -0.58, -0.55, -0.5, -0.47, -0.44, -0.42] }
];

/** Balance-sheet totals, translated into the base currency before aggregation. */
export const assetsBase = accounts
  .filter((a) => a.balance >= 0)
  .reduce((sum, a) => sum + toBase(a.balance, a.currency), 0);

export const liabilitiesBase = accounts
  .filter((a) => a.balance < 0)
  .reduce((sum, a) => sum + toBase(a.balance, a.currency), 0);

/** Total wealth is derived from the account register — never hard-coded. */
export const totalWealth = assetsBase + liabilitiesBase;

/** Normalised 12-month wealth path; the final point is pinned to `totalWealth`. */
const WEALTH_SHAPE = [0.89, 0.904, 0.893, 0.918, 0.93, 0.925, 0.949, 0.961, 0.955, 0.971, 0.988, 1];

const wealthPrev = totalWealth * WEALTH_SHAPE[WEALTH_SHAPE.length - 2];
const totalWealthChange = totalWealth - wealthPrev;

/** Portfolio move for the current business day, in base currency. */
const portfolioDayChange = holdings.reduce((sum, h) => sum + h.baseValue * (h.dayChangePct / 100), 0);

export const summary = {
  totalWealth,
  totalWealthChange,
  totalWealthChangePct: (totalWealthChange / wealthPrev) * 100,
  totalWealthChangePeriod: "current month",
  invested: investedBase,
  cash: accounts
    .filter((a) => a.type === "Current" || a.type === "Investment")
    .reduce((sum, a) => sum + toBase(a.available, a.currency), 0),
  deposits: accounts
    .filter((a) => a.type === "Deposit")
    .reduce((sum, a) => sum + toBase(a.balance, a.currency), 0),
  portfolioDayChange,
  portfolioDayChangePct: (portfolioDayChange / investedBase) * 100,
  ytdReturnPct: latestPerformance.portfolio,
  benchmarkYtdPct: latestPerformance.benchmark,
  oneYearReturnPct: 12.7,
  mtdReturnPct: 1.24,
  incomeYtd: 187_420.35,
  unrealised: 642_115.9,
  mandate: "Discretionary",
  wealthTrend: WEALTH_SHAPE.map((ratio) => (totalWealth / 1_000_000) * ratio),
  benchmarkTrend: WEALTH_SHAPE.map((ratio) => (totalWealth / 1_000_000) * ratio * 0.968)
};

const ASSET_CLASS_META = {
  Equity: { label: "Equities", color: "#1f4938" },
  "Fixed income": { label: "Fixed income", color: "#3c6f57" },
  Fund: { label: "Funds", color: "#7fa58d" },
  Commodity: { label: "Commodities", color: "#b69a62" },
  Cash: { label: "Cash", color: "#c9d5c9" }
} as const;

/**
 * Allocation is rolled up from the position register in base currency, so the
 * donut, the exposure bars and the holdings table always tell the same story.
 */
export const allocation = (Object.keys(ASSET_CLASS_META) as (keyof typeof ASSET_CLASS_META)[])
  .map((assetClass) => {
    const amount = holdings
      .filter((h) => h.assetClass === assetClass)
      .reduce((sum, h) => sum + h.baseValue, 0);
    return {
      label: ASSET_CLASS_META[assetClass].label,
      value: (amount / investedBase) * 100,
      amount,
      color: ASSET_CLASS_META[assetClass].color
    };
  })
  .sort((a, b) => b.amount - a.amount);

export const transactions: Transaction[] = [
  { id: "tx-1", date: "28 Nov 2025", description: "Purchase — Vanguard S&P 500 ETF", type: "Buy", account: "MHZB-5891-8830", amount: -204_976.0, currency: "USD", status: "Settled" },
  { id: "tx-2", date: "27 Nov 2025", description: "Coupon — US Treasury 4.25% 2032", type: "Coupon", account: "MHZB-5891-8830", amount: 53_125.0, currency: "USD", status: "Settled" },
  { id: "tx-3", date: "25 Nov 2025", description: "Dividend — Microsoft Corp.", type: "Dividend", account: "MHZB-5891-8830", amount: 2_340.0, currency: "USD", status: "Settled" },
  { id: "tx-4", date: "22 Nov 2025", description: "Incoming transfer — client instruction", type: "Deposit", account: "MHZB-1024-4417", amount: 250_000.0, currency: "USD", status: "Settled" },
  { id: "tx-5", date: "20 Nov 2025", description: "Sale — Nestlé S.A.", type: "Sell", account: "MHZB-5891-8830", amount: 148_820.0, currency: "CHF", status: "Settled" },
  { id: "tx-6", date: "18 Nov 2025", description: "Management fee — Q4 2025", type: "Fee", account: "MHZB-5891-8830", amount: -11_240.5, currency: "USD", status: "Settled" },
  { id: "tx-7", date: "15 Nov 2025", description: "Purchase — SPDR Gold Shares", type: "Buy", account: "MHZB-5891-8830", amount: -98_472.0, currency: "USD", status: "Pending" }
];

export type Statement = {
  id: string;
  title: string;
  period: string;
  /** Short label for KPI tiles, e.g. "Q3 2025". */
  periodLabel: string;
  scope: string;
  /** Null until the statement is actually issued. */
  issuedOn: string | null;
  /** Populated only while a statement is still scheduled. */
  scheduledFor: string | null;
  pages: number;
  status: "Issued" | "Draft";
};

export const statements: Statement[] = [
  { id: "st-1", title: "Consolidated statement", period: "01 Jul – 30 Sep 2025", periodLabel: "Q3 2025", scope: "All accounts", issuedOn: "06 Oct 2025", scheduledFor: null, pages: 14, status: "Issued" },
  { id: "st-2", title: "Portfolio valuation report", period: "September 2025", periodLabel: "September 2025", scope: "MHZB-5891-8830", issuedOn: "03 Oct 2025", scheduledFor: null, pages: 9, status: "Issued" },
  { id: "st-3", title: "Tax year summary", period: "FY 2024", periodLabel: "FY 2024", scope: "All accounts", issuedOn: "18 Feb 2025", scheduledFor: null, pages: 6, status: "Issued" },
  { id: "st-4", title: "Consolidated statement", period: "01 Oct – 31 Dec 2025", periodLabel: "Q4 2025", scope: "All accounts", issuedOn: null, scheduledFor: "06 Jan 2026", pages: 0, status: "Draft" }
];

export const documents = [
  { id: "doc-1", name: "Passport — identity verification", category: "Identity", addedOn: "14 Jan 2025", fileType: "PDF" as const, size: "1.2 MB" },
  { id: "doc-2", name: "Trust deed — Chen family trust", category: "Legal", addedOn: "02 Sep 2024", fileType: "PDF" as const, size: "3.8 MB" },
  { id: "doc-3", name: "Investment policy statement", category: "Mandate", addedOn: "11 Jun 2025", fileType: "DOCX" as const, size: "284 KB" },
  { id: "doc-4", name: "Tax residency certificate", category: "Tax", addedOn: "22 Apr 2025", fileType: "PDF" as const, size: "512 KB" }
];

export type Notification = {
  id: string;
  title: string;
  category: "Statement" | "Valuation" | "Security" | "Service";
  /** Human-readable timestamp shown in the list. */
  receivedOn: string;
  /** ISO sort key, so ordering never depends on locale parsing. */
  receivedAt: string;
  read: boolean;
};

const notificationsRaw: Notification[] = [
  { id: "n-1", title: "Q3 consolidated statement is available", category: "Statement", receivedOn: "06 Oct 2025 · 08:15", receivedAt: "2025-10-06T08:15", read: false },
  { id: "n-2", title: "Portfolio rebalanced to target allocation", category: "Valuation", receivedOn: "28 Nov 2025 · 16:40", receivedAt: "2025-11-28T16:40", read: false },
  { id: "n-3", title: "New device signed in to your account", category: "Security", receivedOn: "27 Nov 2025 · 09:02", receivedAt: "2025-11-27T09:02", read: true },
  { id: "n-4", title: "Scheduled maintenance — 6 December", category: "Service", receivedOn: "24 Nov 2025 · 12:00", receivedAt: "2025-11-24T12:00", read: true }
];

/** Most recent first — the display order the page promises in its caption. */
export const notifications: Notification[] = [...notificationsRaw].sort((a, b) =>
  b.receivedAt.localeCompare(a.receivedAt)
);

export const messageThreads = [
  { id: "m-1", subject: "Q4 portfolio positioning", participant: "Elena Marchetti", lastUpdate: "28 Nov 2025", unread: 2, snippet: "Attached is the revised allocation proposal reflecting the 2026 rate outlook." },
  { id: "m-2", subject: "Trust distribution instruction", participant: "Elena Marchetti", lastUpdate: "19 Nov 2025", unread: 0, snippet: "Instruction confirmed by operations; settlement scheduled for 2 December." }
];

export type MessageBody = {
  id: string;
  from: "supportAgent" | "client";
  author: string;
  initials: string;
  sentAt: string;
  body: string;
};

export const messageBodies: Record<string, MessageBody[]> = {
  "m-1": [
    {
      id: "m-1-1",
      from: "supportAgent",
      author: "Elena Marchetti",
      initials: "EM",
      sentAt: "28 Nov 2025 · 15:04",
      body: "Good afternoon. Following the November investment committee, I have attached the revised allocation proposal for 2026. The main change is a modest reduction in duration within the fixed income sleeve, funded from cash."
    },
    {
      id: "m-1-2",
      from: "client",
      author: "Jonathan Chen",
      initials: "JC",
      sentAt: "28 Nov 2025 · 16:22",
      body: "Thank you. The proposal looks sensible given the rate outlook. Please proceed with the rebalance and confirm once executed."
    },
    {
      id: "m-1-3",
      from: "supportAgent",
      author: "Elena Marchetti",
      initials: "EM",
      sentAt: "28 Nov 2025 · 16:40",
      body: "Rebalance executed. Trade confirmations are available under Documents, and the updated valuation will be reflected in your next statement."
    }
  ],
  "m-2": [
    {
      id: "m-2-1",
      from: "supportAgent",
      author: "Elena Marchetti",
      initials: "EM",
      sentAt: "19 Nov 2025 · 10:12",
      body: "Instruction received for the trust distribution of USD 150,000 scheduled for 2 December. Operations have confirmed the beneficiary details match the trust deed."
    },
    {
      id: "m-2-2",
      from: "client",
      author: "Jonathan Chen",
      initials: "JC",
      sentAt: "19 Nov 2025 · 11:05",
      body: "Confirmed, thank you. Please use the same account as the previous distribution."
    },
    {
      id: "m-2-3",
      from: "supportAgent",
      author: "Elena Marchetti",
      initials: "EM",
      sentAt: "19 Nov 2025 · 15:48",
      body: "Instruction confirmed by operations; settlement scheduled for 2 December."
    }
  ]
};

export const profileSections = [
  { title: "Identity", rows: [["Full name", client.displayName], ["Date of birth", "04 Aug 1979"], ["Nationality", "Singapore"], ["Country of residence", "Singapore"]] },
  { title: "Contact", rows: [["Email", client.email], ["Mobile", client.mobile], ["Preferred language", "English"], ["Preferred contact", "Secure message"]] },
  { title: "Relationship", rows: [["Client number", client.clientNumber], ["Relationship since", client.relationshipSince], ["Support agent", client.supportAgent], ["Service tier", client.segment]] },
  { title: "Compliance", rows: [["KYC status", "Verified"], ["KYC review due", "18 Feb 2026"], ["Risk profile", client.riskProfile], ["Source of funds", "Documented"]] }
];


