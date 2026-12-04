import type { Locale } from "@/lib/i18n/messages/en";

export type OverviewCopy = {
  eyebrow: string;
  greeting: string;
  subtitle: string;
  totalWealth: string;
  change: string;
  ytd: string;
  ytdFoot: string;
  ytdUnavailable: string;
  invested: string;
  investedFoot: string;
  unitOne: string;
  unitMany: string;
  unrealised: string;
  unrealisedFoot: string;
  performance: string;
  performanceCaption: string;
  performanceEmpty: string;
  allocation: string;
  allocationCaption: string;
  allocationEmpty: string;
  accounts: string;
  accountsCaption: string;
  holdings: string;
  holdingsCaption: string;
  recent: string;
  recentCaption: string;
  allActivity: string;
  noActivityTitle: string;
  noActivityBody: string;
  mandateRisk: string;
  mandateRiskCaption: string;
  mandate: string;
  riskProfile: string;
  baseCurrency: string;
  relationshipSince: string;
  advisor: string;
  clientNumber: string;
  viewAll: string;
  noAccountsTitle: string;
  noAccountsBody: string;
  noPositionsTitle: string;
  /** Idle note for the unrealised cell, so it does not repeat "no positions". */
  unrealisedIdle: string;
  noPositionsBody: string;
  openAccount: string;
  goHoldings: string;
  fundAccount: string;
  mandateDiscretionary: string;
  mandateAdvisory: string;
  mandateNone: string;
  advisorPending: string;
  firstSession: string;
  portfolioPending: string;
  colCurrency: string;
  colBalance: string;
  colAvailable: string;
  colStatus: string;
  colInstrument: string;
  colAssetClass: string;
  colValue: string;
  colWeight: string;
  colDay: string;
};

export const overviewCopy: Record<"en" | "zh", OverviewCopy> = {
  en: {
    eyebrow: "Client portal",
    greeting: "Good morning, {name}.",
    subtitle: "Last sign-in {lastSignIn}",
    totalWealth: "Total wealth",
    change: "{amount} ({pct}) {period}",
    ytd: "Year to date",
    ytdFoot: "Based on confirmed valuations",
    ytdUnavailable: "No confirmed valuation history yet",
    invested: "Invested",
    investedFoot: "{pct}% of total wealth",
    unitOne: "position",
    unitMany: "positions",
    unrealised: "Unrealised gain",
    unrealisedFoot: "Against cost basis · {count} {unit}",
    performance: "Portfolio performance",
    performanceCaption: "Cumulative return, year to date · {range}",
    performanceEmpty: "No valuation history yet. Performance appears after the first confirmed valuation.",
    allocation: "Asset allocation",
    allocationCaption: "Investable portfolio, by market value",
    allocationEmpty: "No positions held. Allocation is shown once the portfolio is funded.",
    accounts: "Accounts",
    accountsCaption: "Balances by account and currency",
    holdings: "Holdings",
    holdingsCaption: "Top positions by market value",
    recent: "Recent transactions",
    recentCaption: "Settled and pending activity",
    allActivity: "All activity",
    noActivityTitle: "No activity yet",
    noActivityBody: "Deposits, trades and fees appear here once the account is funded.",
    mandateRisk: "Mandate and risk",
    mandateRiskCaption: "Current advisory parameters",
    mandate: "Mandate",
    riskProfile: "Risk profile",
    baseCurrency: "Base currency",
    relationshipSince: "Relationship since",
    advisor: "Advisor",
    clientNumber: "Client number",
    viewAll: "View all",
    noAccountsTitle: "No accounts yet",
    noAccountsBody: "Open an account to start funding your relationship.",
    noPositionsTitle: "No positions held",
    unrealisedIdle: "Calculated from reference prices once you hold a position",
    noPositionsBody: "Positions appear after the first trade settles.",
    openAccount: "Open an account",
    goHoldings: "Go to holdings",
    fundAccount: "Fund the account",
    mandateDiscretionary: "Discretionary mandate",
    mandateAdvisory: "Advisory mandate",
    mandateNone: "Mandate not assigned",
    advisorPending: "advisor pending assignment",
  firstSession: "first session",
    portfolioPending: "Valuation history pending",
    colCurrency: "Currency",
    colBalance: "Balance",
    colAvailable: "Available",
    colStatus: "Status",
    colInstrument: "Instrument",
    colAssetClass: "Asset class",
    colValue: "Market value",
    colWeight: "Weight",
    colDay: "Day"
  },
  zh: {
    eyebrow: "客户门户",
    greeting: "{name}，您好。",
    subtitle: "上次登录 {lastSignIn}",
    totalWealth: "总资产",
    change: "{period} {amount}（{pct}）",
    ytd: "年初至今收益",
    ytdFoot: "基于已确认估值序列",
    ytdUnavailable: "尚无已确认的估值序列",
    invested: "持仓市值",
    investedFoot: "占总资产 {pct}%",
    unitOne: "个持仓",
    unitMany: "个持仓",
    unrealised: "未实现盈亏",
    unrealisedFoot: "相对持仓成本 · {count} {unit}",
    performance: "投资组合业绩",
    performanceCaption: "累计收益率 · 年初至今 · {range}",
    performanceEmpty: "暂无估值序列。首次确认估值后，业绩将在此显示。",
    allocation: "资产配置",
    allocationCaption: "按市值计算的可投资组合",
    allocationEmpty: "暂无持仓。完成入资并建仓后，此处将展示资产配置。",
    accounts: "账户",
    accountsCaption: "按账户与币种列示余额",
    holdings: "持仓",
    holdingsCaption: "按市值排序的主要持仓",
    recent: "最近交易",
    recentCaption: "已结算与在途资金活动",
    allActivity: "全部流水",
    noActivityTitle: "暂无资金活动",
    noActivityBody: "账户完成入资后，入资、交易与费用将在此显示。",
    mandateRisk: "委托与风险",
    mandateRiskCaption: "当前顾问服务参数",
    mandate: "委托类型",
    riskProfile: "风险承受能力",
    baseCurrency: "基准货币",
    relationshipSince: "建立关系时间",
    advisor: "客户顾问",
    clientNumber: "客户编号",
    viewAll: "查看全部",
    noAccountsTitle: "尚未开立账户",
    noAccountsBody: "开立账户后即可开始入资。",
    noPositionsTitle: "暂无持仓",
    unrealisedIdle: "建仓后按参考价计算",
    noPositionsBody: "首笔交易结算后，持仓将在此显示。",
    openAccount: "前往开户",
    goHoldings: "前往持仓",
    fundAccount: "前往入资",
    mandateDiscretionary: "全权委托",
    mandateAdvisory: "投资顾问",
    mandateNone: "委托类型尚未设定",
    advisorPending: "待分配客户顾问",
  firstSession: "首次登录",
    portfolioPending: "估值序列待生成",
    colCurrency: "币种",
    colBalance: "账面余额",
    colAvailable: "可用余额",
    colStatus: "状态",
    colInstrument: "标的",
    colAssetClass: "资产类别",
    colValue: "市值",
    colWeight: "权重",
    colDay: "当日"
  }
};

export function overviewFor(locale: Locale): OverviewCopy {
  return locale === "zh" ? overviewCopy.zh : overviewCopy.en;
}
