import type { Locale } from "@/lib/i18n/messages/en";

export type OverviewCopy = {
  eyebrow: string;
  greetings: { morning: string; afternoon: string; evening: string };
  subtitle: string;
  /** Same-day label for the last sign-in line. */
  today: string;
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
  /** Dedicated support agent assigned to the client. */
  supportAgent: string;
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
  /** Kicker above the single action that moves an unfinished account forward. */
  nextStep: string;
  fundAccountBody: string;
  mandateDiscretionary: string;
  mandateAdvisory: string;
  mandateNone: string;
  supportAgentPending: string;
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

export const overviewCopy: Record<Locale, OverviewCopy> = {
  en: {
    eyebrow: "Client portal",
    greetings: {
      morning: "Good morning, {name}.",
      afternoon: "Good afternoon, {name}.",
      evening: "Good evening, {name}."
    },
    subtitle: "Last sign-in {lastSignIn}",
    today: "Today",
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
    supportAgent: "Dedicated support",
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
    nextStep: "Next step",
    fundAccountBody: "Your account is open but has no balance yet. Once funds arrive you can start investing.",
    mandateDiscretionary: "Discretionary mandate",
    mandateAdvisory: "Advisory mandate",
    mandateNone: "Mandate not assigned",
    supportAgentPending: "To be assigned",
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
    greetings: {
      morning: "{name}，早上好。",
      afternoon: "{name}，下午好。",
      evening: "{name}，晚上好。"
    },
    subtitle: "上次登录 {lastSignIn}",
    today: "今天",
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
    mandateRiskCaption: "当前委托与服务参数",
    mandate: "委托类型",
    riskProfile: "风险承受能力",
    baseCurrency: "基准货币",
    relationshipSince: "建立关系时间",
    supportAgent: "专属客服",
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
    nextStep: "下一步",
    fundAccountBody: "账户已开立，但余额仍为零。入金到账后即可开始投资。",
    mandateDiscretionary: "全权委托",
    mandateAdvisory: "投资顾问",
    mandateNone: "委托类型尚未设定",
    supportAgentPending: "待分配",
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
  },
  ja: {
    eyebrow: "クライアントポータル",
    greetings: {
      morning: "{name}様、おはようございます。",
      afternoon: "{name}様、こんにちは。",
      evening: "{name}様、こんばんは。"
    },
    subtitle: "前回のサインイン {lastSignIn}",
    today: "本日",
    totalWealth: "総資産",
    change: "{period} {amount}（{pct}）",
    ytd: "年初来リターン",
    ytdFoot: "確定済みの評価額に基づく",
    ytdUnavailable: "確定済みの評価履歴はまだありません",
    invested: "投資残高",
    investedFoot: "総資産の {pct}%",
    unitOne: "銘柄",
    unitMany: "銘柄",
    unrealised: "評価損益",
    unrealisedFoot: "取得原価比 · {count} {unit}",
    performance: "ポートフォリオ実績",
    performanceCaption: "累積リターン · 年初来 · {range}",
    performanceEmpty: "評価履歴はまだありません。最初の確定評価後に表示されます。",
    allocation: "資産配分",
    allocationCaption: "時価ベースの投資可能ポートフォリオ",
    allocationEmpty: "保有銘柄はありません。入金・建玉後に資産配分が表示されます。",
    accounts: "口座",
    accountsCaption: "口座・通貨別の残高",
    holdings: "保有銘柄",
    holdingsCaption: "時価上位の保有銘柄",
    recent: "最近の取引",
    recentCaption: "決済済みおよび未決済の取引",
    allActivity: "すべての取引",
    noActivityTitle: "取引はまだありません",
    noActivityBody: "入金後、入出金・取引・手数料がここに表示されます。",
    mandateRisk: "運用方針とリスク",
    mandateRiskCaption: "現在の運用方針とサービス設定",
    mandate: "運用方針",
    riskProfile: "リスク許容度",
    baseCurrency: "基準通貨",
    relationshipSince: "お取引開始",
    supportAgent: "専任サポート",
    clientNumber: "お客さま番号",
    viewAll: "すべて表示",
    noAccountsTitle: "口座はまだありません",
    noAccountsBody: "口座を開設して入金を開始してください。",
    noPositionsTitle: "保有銘柄はありません",
    unrealisedIdle: "建玉後、参考価格に基づいて計算されます",
    noPositionsBody: "最初の取引決済後に保有銘柄が表示されます。",
    openAccount: "口座を開設",
    goHoldings: "保有銘柄へ",
    fundAccount: "入金する",
    nextStep: "次のステップ",
    fundAccountBody: "口座は開設済みですが、残高がありません。入金後に投資を開始できます。",
    mandateDiscretionary: "一任運用",
    mandateAdvisory: "アドバイザリー運用",
    mandateNone: "運用方針未設定",
    supportAgentPending: "未割当",
    firstSession: "初回サインイン",
    portfolioPending: "評価履歴を生成中",
    colCurrency: "通貨",
    colBalance: "残高",
    colAvailable: "利用可能額",
    colStatus: "ステータス",
    colInstrument: "銘柄",
    colAssetClass: "資産クラス",
    colValue: "時価",
    colWeight: "比率",
    colDay: "当日"
  },
  es: {
    eyebrow: "Portal del cliente",
    greetings: {
      morning: "Buenos días, {name}.",
      afternoon: "Buenas tardes, {name}.",
      evening: "Buenas noches, {name}."
    },
    subtitle: "Último acceso {lastSignIn}",
    today: "Hoy",
    totalWealth: "Patrimonio total",
    change: "{amount} ({pct}) {period}",
    ytd: "Rentabilidad anual",
    ytdFoot: "Basado en valoraciones confirmadas",
    ytdUnavailable: "Aún no hay historial de valoración confirmado",
    invested: "Invertido",
    investedFoot: "{pct}% del patrimonio total",
    unitOne: "posición",
    unitMany: "posiciones",
    unrealised: "Plusvalía no realizada",
    unrealisedFoot: "Frente al coste de adquisición · {count} {unit}",
    performance: "Rentabilidad de la cartera",
    performanceCaption: "Rentabilidad acumulada, año en curso · {range}",
    performanceEmpty: "Aún no hay historial de valoración. La rentabilidad aparecerá tras la primera valoración confirmada.",
    allocation: "Asignación de activos",
    allocationCaption: "Cartera invertible, por valor de mercado",
    allocationEmpty: "No hay posiciones. La asignación se mostrará cuando la cartera esté financiada.",
    accounts: "Cuentas",
    accountsCaption: "Saldos por cuenta y divisa",
    holdings: "Posiciones",
    holdingsCaption: "Principales posiciones por valor de mercado",
    recent: "Operaciones recientes",
    recentCaption: "Actividad liquidada y pendiente",
    allActivity: "Toda la actividad",
    noActivityTitle: "Aún no hay actividad",
    noActivityBody: "Los ingresos, operaciones y comisiones aparecerán aquí cuando la cuenta esté financiada.",
    mandateRisk: "Mandato y riesgo",
    mandateRiskCaption: "Parámetros actuales del mandato y servicio",
    mandate: "Mandato",
    riskProfile: "Perfil de riesgo",
    baseCurrency: "Divisa base",
    relationshipSince: "Cliente desde",
    supportAgent: "Soporte dedicado",
    clientNumber: "Número de cliente",
    viewAll: "Ver todo",
    noAccountsTitle: "Aún no hay cuentas",
    noAccountsBody: "Abra una cuenta para empezar a financiar su relación.",
    noPositionsTitle: "Sin posiciones",
    unrealisedIdle: "Se calcula con precios de referencia cuando tenga una posición",
    noPositionsBody: "Las posiciones aparecen tras liquidarse la primera operación.",
    openAccount: "Abrir una cuenta",
    goHoldings: "Ir a posiciones",
    fundAccount: "Financiar la cuenta",
    nextStep: "Siguiente paso",
    fundAccountBody: "La cuenta está abierta pero aún no tiene saldo. Podrá invertir en cuanto lleguen los fondos.",
    mandateDiscretionary: "Mandato discrecional",
    mandateAdvisory: "Mandato asesorado",
    mandateNone: "Mandato no asignado",
    supportAgentPending: "Pendiente de asignación",
    firstSession: "primer acceso",
    portfolioPending: "Historial de valoración pendiente",
    colCurrency: "Divisa",
    colBalance: "Saldo",
    colAvailable: "Disponible",
    colStatus: "Estado",
    colInstrument: "Instrumento",
    colAssetClass: "Clase de activo",
    colValue: "Valor de mercado",
    colWeight: "Peso",
    colDay: "Día"
  }
};

export function overviewFor(locale: Locale): OverviewCopy {
  return overviewCopy[locale] ?? overviewCopy.en;
}
