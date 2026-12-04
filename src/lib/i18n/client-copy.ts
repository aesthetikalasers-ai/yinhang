import type { Locale } from "@/lib/i18n/messages/en";

/**
 * Copy for the client banking pages.
 *
 * Separate from the shared navigation catalogue because these strings carry
 * finance-specific wording (settlement, book balance, liabilities, unrealised
 * gain) that must be translated as a set, not word by word.
 */

export type ClientCopy = {
  accounts: {
    eyebrow: string;
    title: string;
    subtitle: string;
    yourAccount: string;
    awaitingFunding: string;
    awaitingFundingNote: string;
    availableToUse: string;
    bookBalance: string;
    opened: string;
    status: string;
    totalAssets: string;
    liabilities: string;
    invested: string;
    availableCash: string;
    securedCollateral: string;
    wealthAccount: string;
    immediatelyAvailable: string;
    monthChange: string;
    pendingTransfers: string;
    pendingTransfersNote: string;
    awaitingApproval: string;
    requested: string;
    from: string;
    to: string;
    amount: string;
    reference: string;
    pendingApproval: string;
    register: string;
    registerCaption: string;
    account: string;
    type: string;
    currency: string;
    available: string;
    footnote: string;
    typeCurrent: string;
    typeInvestment: string;
    typeDeposit: string;
    typeCredit: string;
    statusActive: string;
    statusRestricted: string;
    services: string;
    servicesCaption: string;
    /** Shown instead of the ticket while the address book is empty. */
    payeeFirstTitle: string;
    payeeFirstBody: string;
    addPayee: string;
    servicesRestricted: string;
    sendTransfer: string;
    receiveFunds: string;
    recipientNumber: string;
    intoAccount: string;
    send: string;
    sending: string;
    recordDeposit: string;
    recording: string;
    prepared: string;
    notCreated: string;
    currencyExposure: string;
    currencyExposureCaption: string;
    noBalances: string;
    liquidity: string;
    liquidityCaption: string;
    spendable: string;
    held: string;
    ratio: string;
    liquidityNote: string;
    fundFirstTitle: string;
    fundFirstBody: string;
    depositRecorded: string;
    transferSubmitted: string;
    /** Read-back step shown before a deposit or transfer is sent. */
    availableToSend: string;
    maxAmount: string;
    amountRequired: string;
    amountTooHigh: string;
    recipientRequired: string;
    reviewTransferTitle: string;
    reviewDepositTitle: string;
    reviewCaption: string;
    confirmTransfer: string;
    confirmDeposit: string;
    reviewBack: string;
  };
  transactions: {
    eyebrow: string;
    title: string;
    subtitle: string;
    pendingSettlement: string;
    netMovement: string;
    entries: string;
    cashIn: string;
    cashOut: string;
    cashInFoot: string;
    cashOutFoot: string;
    pendingTotal: string;
    pendingFoot: string;
    prevPage: string;
    nextPage: string;
    pageOf: string;
    sortColumn: string;
    history: string;
    search: string;
    export: string;
    filterAll: string;
    filterBuys: string;
    filterSells: string;
    filterIncome: string;
    filterFees: string;
    filterPending: string;
    colDate: string;
    colDescription: string;
    colType: string;
    colAccount: string;
    colAmount: string;
    colCurrency: string;
    colStatus: string;
    emptyTitle: string;
    emptyBody: string;
    noMatchTitle: string;
    noMatchBody: string;
    clearFilters: string;
    reset: string;
    shown: string;
    baseCurrency: string;
    footnote: string;
    typeBuy: string;
    typeSell: string;
    typeDividend: string;
    typeCoupon: string;
    typeFee: string;
    typeTransfer: string;
    typeDeposit: string;
    typeWithdrawal: string;
    statusSettled: string;
    statusPending: string;
    statusCancelled: string;
    activityMix: string;
    activityMixCaption: string;
  };
  notifications: {
    eyebrow: string;
    title: string;
    subtitle: string;
    unread: string;
    all: string;
    items: string;
    emptyTitle: string;
    emptyBody: string;
    supportLink: string;
    levelInfo: string;
    levelWarning: string;
    levelCritical: string;
  };
  settings: {
    eyebrow: string;
    title: string;
    subtitle: string;
    mfaEnabled: string;
    mfaOff: string;
    preferences: string;
    preferencesCaption: string;
    security: string;
    securityCaption: string;
    sessions: string;
    sessionsCaption: string;
    statementDelivery: string;
    language: string;
    baseCurrency: string;
    timezone: string;
    password: string;
    passwordValue: string;
    mfa: string;
    trustedDevices: string;
    loginAlerts: string;
    change: string;
    manage: string;
    review: string;
    configure: string;
    currentSession: string;
    deliveryInboxEmail: string;
    deliveryInbox: string;
    deliveryEmail: string;
    alertsEnabled: string;
    enabled: string;
    notConfigured: string;
    preferenceTitle: string;
    preferenceCaption: string;
    preferenceLanguage: string;
    preferenceContact: string;
    savePreferences: string;
    savingPreferences: string;
    savedPreferences: string;
    errorPreferences: string;
    contactSecureMessage: string;
    contactEmail: string;
    contactPhone: string;
    deviceLine: string;
    signedInLine: string;
    addressLine: string;
    currentDevice: string;
    trustedDevicesNote: string;
    settingsFootnote: string;
    deliveryHeading: string;
    deliveryCaption: string;
    deliveryManageNote: string;
    securityRowDetail: string;
    securityRowNote: string;
    trustedDevicesValue: string;
  };
};

const enAccounts: ClientCopy["accounts"] = {
    eyebrow: "Client portal · Accounts",
    title: "Accounts",
    subtitle: "Consolidated balances across current, investment, deposit and credit facilities.",
    yourAccount: "Your account",
    awaitingFunding: "Awaiting funding",
    awaitingFundingNote: "Your relationship team is completing the opening deposit. It appears here as soon as it is booked.",
    availableToUse: "Available to use",
    bookBalance: "Book balance",
    opened: "Opened",
    status: "Status",
    totalAssets: "Total assets",
    liabilities: "Liabilities",
    invested: "Invested",
    availableCash: "Available cash",
    securedCollateral: "Secured against portfolio collateral",
    wealthAccount: "Wealth management account",
    immediatelyAvailable: "Immediately available",
    monthChange: "{amount} ({pct}) this month",
    pendingTransfers: "Pending transfers",
    pendingTransfersNote: "The amount is held from available cash until your relationship team approves or rejects it.",
    awaitingApproval: "{count} awaiting approval",
    requested: "Requested",
    from: "From",
    to: "To",
    amount: "Amount",
    reference: "Reference",
    pendingApproval: "Pending approval",
    register: "Account register",
    registerCaption: "Detail by account, currency and status",
    account: "Account",
    type: "Type",
    currency: "Currency",
    available: "Available",
    footnote: "Aggregates are translated into {currency} at indicative rates as at {date}. Native balances are shown beneath each figure.",
    typeCurrent: "Current",
    typeInvestment: "Investment",
    typeDeposit: "Deposit",
    typeCredit: "Credit",
    statusActive: "Active",
    statusRestricted: "Restricted",
    services: "Account services",
    servicesCaption: "Send money to another client — funding and adjustments are handled by your advisory team",
    payeeFirstTitle: "Add a payee before sending money",
    payeeFirstBody: "A transfer can only be sent to a saved payee. Add one and it becomes usable after the 24-hour cooling period.",
    addPayee: "Add a payee",
    servicesRestricted: "Restricted by your relationship team",
    sendTransfer: "Send a transfer",
    receiveFunds: "Receive funds",
    recipientNumber: "Recipient client number",
    intoAccount: "Into account",
    send: "Send transfer",
    sending: "Sending…",
    recordDeposit: "Record deposit",
    recording: "Recording…",
    prepared: "Your account is being prepared",
    notCreated: "Your private current account has not been created yet. Contact your relationship team if this persists.",
    currencyExposure: "Currency exposure",
    currencyExposureCaption: "Balances translated into the base currency",
    noBalances: "No account balances yet.",
    liquidity: "Liquidity",
    liquidityCaption: "Cash available now versus held by pending instructions",
    spendable: "Spendable now",
    held: "Held for approval",
    ratio: "Liquidity ratio",
    liquidityNote: "Held amounts are released if the transfer is rejected and settled if approved.",
  depositRecorded: "Deposit recorded. The amount is available to use now.",
  transferSubmitted: "Transfer submitted. Your relationship team reviews it before the money moves.",
  availableToSend: "Available {amount}",
  maxAmount: "Max",
  amountRequired: "Enter an amount greater than zero.",
  amountTooHigh: "That is more than the available balance of {amount}.",
  recipientRequired: "Enter the recipient's client number.",
  reviewTransferTitle: "Review this transfer",
  reviewDepositTitle: "Review this deposit",
  reviewCaption: "Nothing is sent until you confirm.",
  confirmTransfer: "Confirm and send",
  confirmDeposit: "Confirm deposit",
  reviewBack: "Back",
  fundFirstTitle: "Transfers open once the account is funded",
  fundFirstBody:
    "Record the opening deposit below; your relationship team confirms it and transfers become available. Outgoing transfers stay closed until then."
};

const zhAccounts: ClientCopy["accounts"] = {
  eyebrow: "客户门户 · 账户",
  title: "账户",
  subtitle: "活期、投资、定期与授信账户的合并余额视图。",
  yourAccount: "您的账户",
  awaitingFunding: "等待入资",
  awaitingFundingNote: "客户顾问团队正在办理开户入资，入账后将在此显示。",
  availableToUse: "可用余额",
  bookBalance: "账面余额",
  opened: "开户日期",
  status: "状态",
  totalAssets: "总资产",
  liabilities: "负债",
  invested: "已投资",
  availableCash: "可用现金",
  securedCollateral: "以投资组合资产提供担保",
  wealthAccount: "财富管理账户",
  immediatelyAvailable: "可即时动用",
  monthChange: "本月 {amount}（{pct}）",
  pendingTransfers: "待审批转账",
  pendingTransfersNote: "该笔金额已从可用现金中冻结，待客户顾问团队审批或驳回。",
  awaitingApproval: "{count} 笔待审批",
  requested: "申请时间",
  from: "转出账户",
  to: "转入账户",
  amount: "金额",
  reference: "附言",
  pendingApproval: "待审批",
  register: "账户明细",
  registerCaption: "按账户、币种与状态列示",
  account: "账户",
  type: "类型",
  currency: "币种",
  available: "可用余额",
  footnote: "合并金额按 {date} 的指示性汇率折算为 {currency}；各账户原币余额显示在下方。",
  typeCurrent: "活期",
  typeInvestment: "投资",
  typeDeposit: "定期",
  typeCredit: "授信",
  statusActive: "正常",
  statusRestricted: "受限",
  services: "账户服务",
  servicesCaption: "向其他客户转账；入资与调账由客户顾问团队办理",
  payeeFirstTitle: "先添加收款地址，再发起转账",
  payeeFirstBody: "转账只能发送至已保存的收款地址。添加后需经过 24 小时冷静期方可使用。",
  addPayee: "添加收款地址",
  servicesRestricted: "已被客户顾问团队限制",
  sendTransfer: "发起转账",
  receiveFunds: "入资登记",
  recipientNumber: "收款方客户编号",
  intoAccount: "入账账户",
  send: "提交转账",
  sending: "提交中…",
  recordDeposit: "登记入资",
  recording: "登记中…",
  prepared: "账户正在准备中",
  notCreated: "您的私人活期账户尚未开立。如长时间未解决，请联系客户顾问团队。",
  currencyExposure: "币种敞口",
  currencyExposureCaption: "各币种余额折算为基准货币后的占比",
  noBalances: "暂无账户余额。",
  liquidity: "流动性",
  liquidityCaption: "可即时动用现金与待审批冻结金额",
  spendable: "可即时动用",
  held: "待审批冻结",
  ratio: "流动性比例",
  liquidityNote: "转账被驳回时冻结金额自动释放；审批通过后完成结算扣款。",
  depositRecorded: "入资已记录，金额已可用于交易。",
  transferSubmitted: "转账申请已提交，客户顾问团队审核后资金才会转出。",
  availableToSend: "可用 {amount}",
  maxAmount: "全额",
  amountRequired: "请输入大于零的金额。",
  amountTooHigh: "金额超过可用余额 {amount}。",
  recipientRequired: "请输入收款方客户编号。",
  reviewTransferTitle: "确认转账信息",
  reviewDepositTitle: "确认入资信息",
  reviewCaption: "确认前不会执行任何操作。",
  confirmTransfer: "确认并提交",
  confirmDeposit: "确认入资",
  reviewBack: "返回",
  fundFirstTitle: "入资后可发起转账",
  fundFirstBody: "请先在下方登记开户入资，客户顾问团队确认后即可发起转账；在此之前转出功能暂不开放。"
};

const enTransactions: ClientCopy["transactions"] = {
  eyebrow: "Client portal · Transactions",
  title: "Transactions",
  subtitle: "Recorded activity across all accounts, including settled and pending items.",
  pendingSettlement: "{count} pending settlement",
  netMovement: "Net movement",
  entries: "Across {count} entries · {currency}",
  cashIn: "Cash in",
  cashOut: "Cash out",
  cashInFoot: "Coupons, dividends and transfers",
  cashOutFoot: "Purchases and management fees",
  pendingTotal: "Pending settlement",
  pendingFoot: "{count} instructions awaiting approval",
  prevPage: "Previous",
  nextPage: "Next",
  pageOf: "Page {page} of {total}",
  sortColumn: "Sort by {column}",
  history: "Transaction history",
  search: "Search description, account or type",
  export: "Export",
  filterAll: "All activity",
  filterBuys: "Buys",
  filterSells: "Sells",
  filterIncome: "Income",
  filterFees: "Fees",
  filterPending: "Pending",
  colDate: "Date",
  colDescription: "Description",
  colType: "Type",
  colAccount: "Account",
  colAmount: "Amount",
  colCurrency: "Currency",
  colStatus: "Status",
  emptyTitle: "No transactions yet",
  emptyBody: "Settled and pending activity appears here once your account is funded.",
  noMatchTitle: "No entries match your search",
  noMatchBody: "Try another description, account number or activity type.",
  clearFilters: "Clear filters",
  reset: "Reset",
  shown: "{shown} of {total} entries shown",
  baseCurrency: "Base currency {currency}",
  footnote: "Totals are translated into {currency} at indicative rates as at {date}; each entry is shown in the currency it was booked in.",
  typeBuy: "Buy",
  typeSell: "Sell",
  typeDividend: "Dividend",
  typeCoupon: "Coupon",
  typeFee: "Fee",
  typeTransfer: "Transfer",
  typeDeposit: "Deposit",
  typeWithdrawal: "Withdrawal",
  statusSettled: "Settled",
  statusPending: "Pending",
  statusCancelled: "Cancelled",
  activityMix: "Activity mix",
  activityMixCaption: "Share of gross movement by transaction type"
};

const zhTransactions: ClientCopy["transactions"] = {
  eyebrow: "客户门户 · 交易",
  title: "交易记录",
  subtitle: "全部账户的已记录流水，包括已结算与在途交易。",
  pendingSettlement: "{count} 笔待结算",
  netMovement: "净资金变动",
  entries: "共 {count} 笔 · {currency}",
  cashIn: "资金流入",
  cashOut: "资金流出",
  cashInFoot: "派息、分红与转入",
  cashOutFoot: "买入与账户管理费",
  pendingTotal: "待结算金额",
  pendingFoot: "{count} 笔待审批指令",
  prevPage: "上一页",
  nextPage: "下一页",
  pageOf: "第 {page} / {total} 页",
  sortColumn: "按{column}排序",
  history: "交易流水",
  search: "搜索摘要、账户或类型",
  export: "导出",
  filterAll: "全部",
  filterBuys: "买入",
  filterSells: "卖出",
  filterIncome: "收益",
  filterFees: "费用",
  filterPending: "在途",
  colDate: "日期",
  colDescription: "摘要",
  colType: "类型",
  colAccount: "账户",
  colAmount: "金额",
  colCurrency: "币种",
  colStatus: "状态",
  emptyTitle: "暂无交易记录",
  emptyBody: "账户完成入资后，已结算与在途流水将在此显示。",
  noMatchTitle: "没有匹配的流水",
  noMatchBody: "请尝试其他摘要、账户号或交易类型。",
  clearFilters: "清除筛选",
  reset: "重置",
  shown: "显示 {shown} / {total} 笔",
  baseCurrency: "基准货币 {currency}",
  footnote: "合计金额按 {date} 的指示性汇率折算为 {currency}；每笔流水按记账币种列示。",
  typeBuy: "买入",
  typeSell: "卖出",
  typeDividend: "分红",
  typeCoupon: "派息",
  typeFee: "费用",
  typeTransfer: "转账",
  typeDeposit: "入资",
  typeWithdrawal: "出金",
  statusSettled: "已结算",
  statusPending: "在途",
  statusCancelled: "已撤销",
  activityMix: "交易结构",
  activityMixCaption: "按交易类型统计的资金变动占比"
};

const enNotifications: ClientCopy["notifications"] = {
  eyebrow: "Client portal · Notifications",
  title: "Notifications",
  subtitle: "Statement, valuation, security, and service updates for your relationship.",
  unread: "{count} unread",
  all: "All notifications",
  items: "{count} items · most recent first",
  emptyTitle: "No notifications yet",
  emptyBody: "Statement, security and service updates appear here.",
  supportLink: "Contact your support team",
  levelInfo: "Service",
  levelWarning: "Warning",
  levelCritical: "Security"
};

const zhNotifications: ClientCopy["notifications"] = {
  eyebrow: "客户门户 · 通知",
  title: "通知",
  subtitle: "对账单、估值、安全与服务类更新。",
  unread: "{count} 条未读",
  all: "全部通知",
  items: "共 {count} 条 · 按时间倒序",
  emptyTitle: "暂无通知",
  emptyBody: "对账单、安全与服务更新将在此显示。",
  supportLink: "联系您的客服团队",
  levelInfo: "服务",
  levelWarning: "提醒",
  levelCritical: "安全"
};

const enSettings: ClientCopy["settings"] = {
  eyebrow: "Client portal · Settings",
  title: "Settings",
  subtitle: "Delivery preferences and account security for {clientNumber}.",
  mfaEnabled: "MFA enabled",
  mfaOff: "MFA not configured",
  preferences: "Preferences",
  preferencesCaption: "How information is delivered to you",
  security: "Security",
  securityCaption: "Sign-in protection for this account",
  sessions: "Active sessions",
  sessionsCaption: "Devices currently signed in",
  statementDelivery: "Statement delivery",
  language: "Language",
  baseCurrency: "Base currency",
  timezone: "Time zone",
  password: "Password",
  passwordValue: "Last changed on registration",
  mfa: "Multi-factor authentication",
  trustedDevices: "Trusted devices",
  loginAlerts: "Login alerts",
  change: "Change",
  manage: "Manage",
  review: "Review",
  configure: "Configure",
  currentSession: "Current session · {detail}",
  deliveryInboxEmail: "Portal inbox and email",
  deliveryInbox: "Portal inbox only",
  deliveryEmail: "Email only",
  alertsEnabled: "Enabled for new devices",
  enabled: "Enabled",
  notConfigured: "Not set up",
  preferenceTitle: "Preferences",
  preferenceCaption: "Language and the channel we use to reach you. Changes apply immediately.",
  preferenceLanguage: "Preferred language",
  preferenceContact: "Preferred contact",
  savePreferences: "Save preferences",
  savingPreferences: "Saving…",
  savedPreferences: "Preferences updated.",
  errorPreferences: "The preference could not be saved. Please try again.",
  contactSecureMessage: "Secure message",
  contactEmail: "Email",
  contactPhone: "Phone",
  deviceLine: "Device",
  signedInLine: "Signed in",
  addressLine: "Session IP",
  currentDevice: "This device",
  trustedDevicesNote:
    "Only this browser is marked as trusted. Additional devices are added when you sign in with “Remember this device”; remove them here and the next sign-in asks for a full password again.",
  settingsFootnote:
    "Session details are recorded for security review. Report anything you do not recognise to your relationship team through secure messages.",
  deliveryHeading: "Delivery and display",
  deliveryCaption: "How statements arrive and which currency and time zone figures use",
  deliveryManageNote:
    "Statement delivery, base currency and time zone are part of your service agreement. Ask your relationship team through secure messages to change them.",
  securityRowDetail: "{label} changes are verified by your relationship team before they take effect.",
  securityRowNote: "Send a secure message and we will confirm the next step with you.",
  trustedDevicesValue: "1 device · this browser"
};

const zhSettings: ClientCopy["settings"] = {
  eyebrow: "客户门户 · 设置",
  title: "设置",
  subtitle: "客户号 {clientNumber} 的送达偏好与账户安全设置。",
  mfaEnabled: "多因素认证已启用",
  mfaOff: "多因素认证未启用",
  preferences: "偏好设置",
  preferencesCaption: "信息送达方式",
  security: "安全设置",
  securityCaption: "本账户的登录保护",
  sessions: "活跃会话",
  sessionsCaption: "当前已登录的设备",
  statementDelivery: "对账单送达",
  language: "语言",
  baseCurrency: "基准货币",
  timezone: "时区",
  password: "登录密码",
  passwordValue: "注册时设置，尚未修改",
  mfa: "多因素认证",
  trustedDevices: "受信设备",
  loginAlerts: "登录提醒",
  change: "修改",
  manage: "管理",
  review: "查看",
  configure: "设置",
  currentSession: "当前会话 · {detail}",
  deliveryInboxEmail: "门户消息与电子邮件",
  deliveryInbox: "仅门户消息",
  deliveryEmail: "仅电子邮件",
  alertsEnabled: "新设备登录时提醒",
  enabled: "已启用",
  notConfigured: "尚未设置",
  preferenceTitle: "偏好设置",
  preferenceCaption: "界面语言与客户服务联系渠道；保存后立即生效。",
  preferenceLanguage: "首选语言",
  preferenceContact: "首选联系方式",
  savePreferences: "保存偏好",
  savingPreferences: "保存中…",
  savedPreferences: "偏好已更新。",
  errorPreferences: "偏好未能保存，请稍后重试。",
  contactSecureMessage: "安全消息",
  contactEmail: "电子邮件",
  contactPhone: "电话",
  deviceLine: "设备",
  signedInLine: "登录时间",
  addressLine: "会话 IP",
  currentDevice: "当前设备",
  trustedDevicesNote:
    "目前仅本浏览器被标记为受信设备。勾选“记住此设备”登录时会新增设备记录；在此移除后，下次登录需重新输入完整密码。",
  settingsFootnote:
    "会话信息会留存用于安全审查。如发现无法识别的登录，请通过安全消息告知客户顾问团队。",
  deliveryHeading: "送达与显示",
  deliveryCaption: "对账单送达方式，以及金额采用的币种与时区",
  deliveryManageNote: "对账单送达方式、基准货币与时区属于服务协议内容，如需变更请通过安全消息联系客户顾问团队。",
  securityRowDetail: "{label}的变更须经客户顾问团队核验后生效。",
  securityRowNote: "请通过安全消息告知我们，我们会与您确认下一步。",
  trustedDevicesValue: "1 台设备 · 当前浏览器"
};

export const clientCopy: Record<Locale, ClientCopy> = {
  en: {
    accounts: enAccounts,
    transactions: enTransactions,
    notifications: enNotifications,
    settings: enSettings
  },
  zh: {
    accounts: zhAccounts,
    transactions: zhTransactions,
    notifications: zhNotifications,
    settings: zhSettings
  },
  ja: {
    accounts: enAccounts,
    transactions: enTransactions,
    notifications: enNotifications,
    settings: enSettings
  },
  es: {
    accounts: enAccounts,
    transactions: enTransactions,
    notifications: enNotifications,
    settings: enSettings
  }
} as Record<Locale, ClientCopy>;

export function clientFor(locale: Locale): ClientCopy {
  return clientCopy[locale] ?? clientCopy.en;
}


