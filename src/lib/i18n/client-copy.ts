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
    frozenBalanceNote: string;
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
    /** Amount-only variant used before a valuation history exists. */
    monthChangeAmount: string;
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
    /** Readable account names used when the ledger name is bank-internal. */
    nameCurrent: string;
    nameDeposit: string;
    nameInvestment: string;
    nameCredit: string;
    statusActive: string;
    statusRestricted: string;
    statusFrozen: string;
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
    /** Action label for clearing the unread badge on every notice. */
    markAllRead: string;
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
    /** Display names for the stored preferredLanguage values. */
    languageNames: Record<string, string>;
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
    /** Session list sign-out button. */
    signOut: string;
    /** Fallback when the user agent names no browser. */
    unknownBrowser: string;
    /** Fallback when the user agent names no platform. */
    unknownPlatform: string;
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
    awaitingFundingNote: "Your dedicated support team is completing the opening deposit. It appears here as soon as it is booked.",
    availableToUse: "Available to use",
    frozenBalanceNote: "Frozen · cannot be moved",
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
    monthChangeAmount: "{amount} this month",
    pendingTransfers: "Pending transfers",
    pendingTransfersNote: "The amount is held from available cash until your dedicated support team approves or rejects it.",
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
    nameCurrent: "Private current account",
    nameDeposit: "Term deposit",
    nameInvestment: "Investment account",
    nameCredit: "Credit account",
    statusActive: "Active",
    statusRestricted: "Restricted",
    statusFrozen: "Frozen",
    services: "Account services",
    servicesCaption: "Send money to another client — funding and adjustments are handled by your dedicated support team",
    payeeFirstTitle: "Add a payee before sending money",
    payeeFirstBody: "A transfer can only be sent to a saved payee. Add one and it becomes usable after the 24-hour cooling period.",
    addPayee: "Add a payee",
    servicesRestricted: "Frozen by your dedicated support team",
    sendTransfer: "Send a transfer",
    receiveFunds: "Receive funds",
    recipientNumber: "Recipient client number",
    intoAccount: "Into account",
    send: "Send transfer",
    sending: "Sending…",
    recordDeposit: "Record deposit",
    recording: "Recording…",
    prepared: "Your account is being prepared",
    notCreated: "Your private current account has not been created yet. Contact your dedicated support team if this persists.",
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
  transferSubmitted: "Transfer submitted. Your dedicated support team reviews it before the money moves.",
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
    "Record the opening deposit below; your dedicated support team confirms it and transfers become available. Outgoing transfers stay closed until then."
};

const zhAccounts: ClientCopy["accounts"] = {
  eyebrow: "客户门户 · 账户",
  title: "账户",
  subtitle: "活期、投资、定期与授信账户的合并余额视图。",
  yourAccount: "您的账户",
  awaitingFunding: "等待入资",
  awaitingFundingNote: "专属客服团队正在办理开户入资，入账后将在此显示。",
  availableToUse: "可用余额",
  frozenBalanceNote: "已冻结 · 暂不可动用",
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
  monthChangeAmount: "本月 {amount}",
  pendingTransfers: "待审批转账",
  pendingTransfersNote: "该笔金额已从可用现金中冻结，待专属客服团队审批或驳回。",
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
  nameCurrent: "私人活期账户",
  nameDeposit: "定期存款",
  nameInvestment: "投资账户",
  nameCredit: "授信账户",
  statusActive: "正常",
  statusRestricted: "受限",
  statusFrozen: "已冻结",
  services: "账户服务",
  servicesCaption: "向其他客户转账；入资与调账由专属客服团队办理",
  payeeFirstTitle: "先添加收款地址，再发起转账",
  payeeFirstBody: "转账只能发送至已保存的收款地址。添加后需经过 24 小时冷静期方可使用。",
  addPayee: "添加收款地址",
  servicesRestricted: "已被专属客服团队冻结",
  sendTransfer: "发起转账",
  receiveFunds: "入资登记",
  recipientNumber: "收款方客户编号",
  intoAccount: "入账账户",
  send: "提交转账",
  sending: "提交中…",
  recordDeposit: "登记入资",
  recording: "登记中…",
  prepared: "账户正在准备中",
  notCreated: "您的私人活期账户尚未开立。如长时间未解决，请联系专属客服团队。",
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
  transferSubmitted: "转账申请已提交，专属客服团队审核后资金才会转出。",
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
  fundFirstBody: "请先在下方登记开户入资，专属客服团队确认后即可发起转账；在此之前转出功能暂不开放。"
};

const jaAccounts: ClientCopy["accounts"] = {
  eyebrow: "クライアントポータル · 口座",
  title: "口座",
  subtitle: "普通預金・投資・定期・クレジット口座の残高をまとめて表示します。",
  yourAccount: "お客さまの口座",
  awaitingFunding: "入金待ち",
  awaitingFundingNote: "専任サポートが初回入金を処理しています。記帳され次第ここに表示されます。",
  availableToUse: "利用可能額",
  frozenBalanceNote: "凍結中 · 移動できません",
  bookBalance: "帳簿残高",
  opened: "開設日",
  status: "ステータス",
  totalAssets: "総資産",
  liabilities: "負債",
  invested: "投資残高",
  availableCash: "利用可能現金",
  securedCollateral: "ポートフォリオ担保による担保",
  wealthAccount: "ウェルスマネジメント口座",
  immediatelyAvailable: "即時利用可能",
  monthChange: "今月 {amount}（{pct}）",
  monthChangeAmount: "今月 {amount}",
  pendingTransfers: "未決済の振込",
  pendingTransfersNote: "専任サポートが承認または否認するまで、金額は利用可能現金から確保されます。",
  awaitingApproval: "{count} 件が承認待ち",
  requested: "申請日時",
  from: "振込元",
  to: "振込先",
  amount: "金額",
  reference: "参照番号",
  pendingApproval: "承認待ち",
  register: "口座一覧",
  registerCaption: "口座・通貨・ステータス別の明細",
  account: "口座",
  type: "種類",
  currency: "通貨",
  available: "利用可能額",
  footnote:
    "集計額は {date} 時点の参考レートで {currency} に換算しています。各口座の原通貨残高は各金額の下に表示されます。",
  typeCurrent: "普通預金",
  typeInvestment: "投資",
  typeDeposit: "定期",
  typeCredit: "クレジット",
  nameCurrent: "個人用普通預金口座",
  nameDeposit: "定期預金",
  nameInvestment: "投資口座",
  nameCredit: "クレジット口座",
  statusActive: "有効",
  statusRestricted: "制限中",
  statusFrozen: "凍結中",
  services: "口座サービス",
  servicesCaption: "他のお客さまへの送金。入金と調整は専任サポートが処理します。",
  payeeFirstTitle: "送金前に受取人を登録してください",
  payeeFirstBody:
    "送金は登録済みの受取人にのみ行えます。登録後、24時間のクーリング期間を経て利用可能になります。",
  addPayee: "受取人を追加",
  servicesRestricted: "専任サポートにより凍結されています",
  sendTransfer: "振込を送信",
  receiveFunds: "入金を受け取る",
  recipientNumber: "受取人のお客さま番号",
  intoAccount: "入金先口座",
  send: "振込を送信",
  sending: "送信中…",
  recordDeposit: "入金を記録",
  recording: "記録中…",
  prepared: "口座を準備しています",
  notCreated: "個人用普通預金口座はまだ開設されていません。改善しない場合は専任サポートにご連絡ください。",
  currencyExposure: "通貨エクスポージャー",
  currencyExposureCaption: "基準通貨に換算した残高",
  noBalances: "口座残高はまだありません。",
  liquidity: "流動性",
  liquidityCaption: "現在利用可能な現金と、未決済指示により確保中の金額",
  spendable: "現在利用可能",
  held: "承認待ちで確保中",
  ratio: "流動性比率",
  liquidityNote: "確保中の金額は、振込が否認されれば解放され、承認されれば決済されます。",
  depositRecorded: "入金を記録しました。金額はすぐに利用できます。",
  transferSubmitted: "振込を送信しました。資金移動前に専任サポートが確認します。",
  availableToSend: "利用可能 {amount}",
  maxAmount: "上限",
  amountRequired: "0 より大きい金額を入力してください。",
  amountTooHigh: "利用可能残高 {amount} を超えています。",
  recipientRequired: "受取人のお客さま番号を入力してください。",
  reviewTransferTitle: "振込内容を確認",
  reviewDepositTitle: "入金内容を確認",
  reviewCaption: "確認するまで送信されません。",
  confirmTransfer: "確認して送信",
  confirmDeposit: "入金を確認",
  reviewBack: "戻る",
  fundFirstTitle: "入金後、振込が利用可能になります",
  fundFirstBody:
    "以下で初回入金を記録してください。専任サポートが確認すると振込が利用可能になります。それまでは送金できません。"
};

const esAccounts: ClientCopy["accounts"] = {
  eyebrow: "Portal del cliente · Cuentas",
  title: "Cuentas",
  subtitle: "Saldos consolidados de cuentas corrientes, de inversión, depósitos y crédito.",
  yourAccount: "Su cuenta",
  awaitingFunding: "Pendiente de financiación",
  awaitingFundingNote:
    "Su equipo de soporte dedicado está completando el ingreso inicial. Aparecerá aquí en cuanto se registre.",
  availableToUse: "Disponible",
  frozenBalanceNote: "Congelado · no se puede mover",
  bookBalance: "Saldo contable",
  opened: "Apertura",
  status: "Estado",
  totalAssets: "Activos totales",
  liabilities: "Pasivos",
  invested: "Invertido",
  availableCash: "Efectivo disponible",
  securedCollateral: "Garantizado con la garantía de la cartera",
  wealthAccount: "Cuenta de gestión de patrimonios",
  immediatelyAvailable: "Disponible de inmediato",
  monthChange: "{amount} ({pct}) este mes",
  monthChangeAmount: "{amount} este mes",
  pendingTransfers: "Transferencias pendientes",
  pendingTransfersNote:
    "El importe se retiene del efectivo disponible hasta que su equipo de soporte dedicado lo apruebe o rechace.",
  awaitingApproval: "{count} pendientes de aprobación",
  requested: "Solicitada",
  from: "Desde",
  to: "Hasta",
  amount: "Importe",
  reference: "Referencia",
  pendingApproval: "Pendiente de aprobación",
  register: "Registro de cuentas",
  registerCaption: "Detalle por cuenta, divisa y estado",
  account: "Cuenta",
  type: "Tipo",
  currency: "Divisa",
  available: "Disponible",
  footnote:
    "Los totales se convierten a {currency} con tipos indicativos a {date}. Los saldos en su divisa original se muestran bajo cada importe.",
  typeCurrent: "Corriente",
  typeInvestment: "Inversión",
  typeDeposit: "Depósito",
  typeCredit: "Crédito",
  nameCurrent: "Cuenta corriente privada",
  nameDeposit: "Depósito a plazo",
  nameInvestment: "Cuenta de inversión",
  nameCredit: "Cuenta de crédito",
  statusActive: "Activa",
  statusRestricted: "Restringida",
  statusFrozen: "Congelada",
  services: "Servicios de cuenta",
  servicesCaption:
    "Envíe dinero a otro cliente: la financiación y los ajustes los gestiona su equipo de soporte dedicado",
  payeeFirstTitle: "Añada un beneficiario antes de enviar dinero",
  payeeFirstBody:
    "Solo puede enviarse una transferencia a un beneficiario guardado. Añádalo y estará disponible tras el periodo de enfriamiento de 24 horas.",
  addPayee: "Añadir beneficiario",
  servicesRestricted: "Congelado por su equipo de soporte dedicado",
  sendTransfer: "Enviar transferencia",
  receiveFunds: "Recibir fondos",
  recipientNumber: "Número de cliente del destinatario",
  intoAccount: "Cuenta de destino",
  send: "Enviar transferencia",
  sending: "Enviando…",
  recordDeposit: "Registrar ingreso",
  recording: "Registrando…",
  prepared: "Su cuenta se está preparando",
  notCreated:
    "Su cuenta corriente privada aún no se ha creado. Contacte con su equipo de soporte dedicado si persiste.",
  currencyExposure: "Exposición por divisa",
  currencyExposureCaption: "Saldos convertidos a la divisa base",
  noBalances: "Aún no hay saldos de cuenta.",
  liquidity: "Liquidez",
  liquidityCaption: "Efectivo disponible ahora frente al retenido por instrucciones pendientes",
  spendable: "Disponible ahora",
  held: "Retenido para aprobación",
  ratio: "Ratio de liquidez",
  liquidityNote:
    "Los importes retenidos se liberan si se rechaza la transferencia y se liquidan si se aprueba.",
  depositRecorded: "Ingreso registrado. El importe está disponible ahora.",
  transferSubmitted:
    "Transferencia enviada. Su equipo de soporte dedicado la revisa antes de mover el dinero.",
  availableToSend: "Disponible {amount}",
  maxAmount: "Máx.",
  amountRequired: "Introduzca un importe mayor que cero.",
  amountTooHigh: "Supera el saldo disponible de {amount}.",
  recipientRequired: "Introduzca el número de cliente del destinatario.",
  reviewTransferTitle: "Revisar esta transferencia",
  reviewDepositTitle: "Revisar este ingreso",
  reviewCaption: "No se envía nada hasta que confirme.",
  confirmTransfer: "Confirmar y enviar",
  confirmDeposit: "Confirmar ingreso",
  reviewBack: "Atrás",
  fundFirstTitle: "Las transferencias se habilitan al financiar la cuenta",
  fundFirstBody:
    "Registre el ingreso inicial abajo; su equipo de soporte dedicado lo confirma y las transferencias quedan disponibles. Hasta entonces, las salidas permanecen cerradas."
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

const jaTransactions: ClientCopy["transactions"] = {
  eyebrow: "クライアントポータル · 取引",
  title: "取引履歴",
  subtitle: "全口座の記録済み取引（決済済み・未決済を含む）。",
  pendingSettlement: "{count} 件が決済待ち",
  netMovement: "純増減",
  entries: "{count} 件 · {currency}",
  cashIn: "入金",
  cashOut: "出金",
  cashInFoot: "利息、配当、振込",
  cashOutFoot: "購入および管理手数料",
  pendingTotal: "決済待ち",
  pendingFoot: "{count} 件が承認待ち",
  prevPage: "前へ",
  nextPage: "次へ",
  pageOf: "{total} ページ中 {page} ページ",
  sortColumn: "{column} で並べ替え",
  history: "取引履歴",
  search: "摘要、口座、種類で検索",
  export: "エクスポート",
  filterAll: "すべて",
  filterBuys: "買付",
  filterSells: "売却",
  filterIncome: "収益",
  filterFees: "手数料",
  filterPending: "未決済",
  colDate: "日付",
  colDescription: "摘要",
  colType: "種類",
  colAccount: "口座",
  colAmount: "金額",
  colCurrency: "通貨",
  colStatus: "ステータス",
  emptyTitle: "取引はまだありません",
  emptyBody: "入金後、決済済み・未決済の取引がここに表示されます。",
  noMatchTitle: "検索に一致する取引はありません",
  noMatchBody: "摘要、口座番号、取引種類を変えてお試しください。",
  clearFilters: "フィルターを解除",
  reset: "リセット",
  shown: "{total} 件中 {shown} 件を表示",
  baseCurrency: "基準通貨 {currency}",
  footnote:
    "合計は {date} 時点の参考レートで {currency} に換算しています。各取引は記帳時の通貨で表示されます。",
  typeBuy: "買付",
  typeSell: "売却",
  typeDividend: "配当",
  typeCoupon: "利息",
  typeFee: "手数料",
  typeTransfer: "振込",
  typeDeposit: "入金",
  typeWithdrawal: "出金",
  statusSettled: "決済済み",
  statusPending: "未決済",
  statusCancelled: "取消済み",
  activityMix: "取引構成",
  activityMixCaption: "取引種類別の総資金移動に占める割合"
};

const esTransactions: ClientCopy["transactions"] = {
  eyebrow: "Portal del cliente · Operaciones",
  title: "Operaciones",
  subtitle: "Actividad registrada en todas las cuentas, incluidas las liquidadas y pendientes.",
  pendingSettlement: "{count} pendientes de liquidación",
  netMovement: "Movimiento neto",
  entries: "En {count} apuntes · {currency}",
  cashIn: "Entradas",
  cashOut: "Salidas",
  cashInFoot: "Cupones, dividendos y transferencias",
  cashOutFoot: "Compras y comisiones de gestión",
  pendingTotal: "Pendiente de liquidación",
  pendingFoot: "{count} instrucciones pendientes de aprobación",
  prevPage: "Anterior",
  nextPage: "Siguiente",
  pageOf: "Página {page} de {total}",
  sortColumn: "Ordenar por {column}",
  history: "Historial de operaciones",
  search: "Buscar descripción, cuenta o tipo",
  export: "Exportar",
  filterAll: "Toda la actividad",
  filterBuys: "Compras",
  filterSells: "Ventas",
  filterIncome: "Rentas",
  filterFees: "Comisiones",
  filterPending: "Pendientes",
  colDate: "Fecha",
  colDescription: "Descripción",
  colType: "Tipo",
  colAccount: "Cuenta",
  colAmount: "Importe",
  colCurrency: "Divisa",
  colStatus: "Estado",
  emptyTitle: "Aún no hay operaciones",
  emptyBody: "La actividad liquidada y pendiente aparecerá aquí cuando se financie su cuenta.",
  noMatchTitle: "Ningún apunte coincide con su búsqueda",
  noMatchBody: "Pruebe otra descripción, número de cuenta o tipo de actividad.",
  clearFilters: "Borrar filtros",
  reset: "Restablecer",
  shown: "Mostrando {shown} de {total} apuntes",
  baseCurrency: "Divisa base {currency}",
  footnote:
    "Los totales se convierten a {currency} con tipos indicativos a {date}; cada apunte se muestra en la divisa en que se registró.",
  typeBuy: "Compra",
  typeSell: "Venta",
  typeDividend: "Dividendo",
  typeCoupon: "Cupón",
  typeFee: "Comisión",
  typeTransfer: "Transferencia",
  typeDeposit: "Ingreso",
  typeWithdrawal: "Retirada",
  statusSettled: "Liquidada",
  statusPending: "Pendiente",
  statusCancelled: "Cancelada",
  activityMix: "Composición de la actividad",
  activityMixCaption: "Proporción del movimiento bruto por tipo de operación"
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
  markAllRead: "Mark all as read",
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
  markAllRead: "全部标为已读",
  levelInfo: "服务",
  levelWarning: "提醒",
  levelCritical: "安全"
};

const jaNotifications: ClientCopy["notifications"] = {
  eyebrow: "クライアントポータル · お知らせ",
  title: "お知らせ",
  subtitle: "明細書、評価額、セキュリティ、サービスに関する更新。",
  unread: "{count} 件未読",
  all: "すべてのお知らせ",
  items: "{count} 件 · 新しい順",
  emptyTitle: "お知らせはまだありません",
  emptyBody: "明細書、セキュリティ、サービスに関する更新がここに表示されます。",
  supportLink: "サポートチームに連絡",
  markAllRead: "すべて既読にする",
  levelInfo: "サービス",
  levelWarning: "注意",
  levelCritical: "セキュリティ"
};

const esNotifications: ClientCopy["notifications"] = {
  eyebrow: "Portal del cliente · Notificaciones",
  title: "Notificaciones",
  subtitle: "Actualizaciones de extractos, valoración, seguridad y servicio de su relación.",
  unread: "{count} sin leer",
  all: "Todas las notificaciones",
  items: "{count} elementos · más recientes primero",
  emptyTitle: "Aún no hay notificaciones",
  emptyBody: "Las actualizaciones de extractos, seguridad y servicio aparecerán aquí.",
  supportLink: "Contactar con su equipo de soporte",
  markAllRead: "Marcar todo como leído",
  levelInfo: "Servicio",
  levelWarning: "Aviso",
  levelCritical: "Seguridad"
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
  languageNames: {
    en: "English",
    zh: "Chinese (Simplified)",
    ja: "Japanese",
    es: "Spanish"
  },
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
  signOut: "Sign out",
  unknownBrowser: "Browser",
  unknownPlatform: "Unknown",
  trustedDevicesNote:
    "Only this browser is marked as trusted. Additional devices are added when you sign in with “Remember this device”; remove them here and the next sign-in asks for a full password again.",
  settingsFootnote:
    "Session details are recorded for security review. Report anything you do not recognise to your dedicated support team through secure messages.",
  deliveryHeading: "Delivery and display",
  deliveryCaption: "How statements arrive and which currency and time zone figures use",
  deliveryManageNote:
    "Statement delivery, base currency and time zone are part of your service agreement. Ask your dedicated support team through secure messages to change them.",
  securityRowDetail: "{label} changes are verified by your dedicated support team before they take effect.",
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
  languageNames: {
    en: "英语",
    zh: "中文（简体）",
    ja: "日语",
    es: "西班牙语"
  },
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
  signOut: "退出登录",
  unknownBrowser: "浏览器",
  unknownPlatform: "未知",
  trustedDevicesNote:
    "目前仅本浏览器被标记为受信设备。勾选“记住此设备”登录时会新增设备记录；在此移除后，下次登录需重新输入完整密码。",
  settingsFootnote:
    "会话信息会留存用于安全审查。如发现无法识别的登录，请通过安全消息告知专属客服团队。",
  deliveryHeading: "送达与显示",
  deliveryCaption: "对账单送达方式，以及金额采用的币种与时区",
  deliveryManageNote: "对账单送达方式、基准货币与时区属于服务协议内容，如需变更请通过安全消息联系专属客服团队。",
  securityRowDetail: "{label}的变更须经专属客服团队核验后生效。",
  securityRowNote: "请通过安全消息告知我们，我们会与您确认下一步。",
  trustedDevicesValue: "1 台设备 · 当前浏览器"
};

const jaSettings: ClientCopy["settings"] = {
  eyebrow: "クライアントポータル · 設定",
  title: "設定",
  subtitle: "{clientNumber} の配信設定とアカウントセキュリティ。",
  mfaEnabled: "多要素認証は有効",
  mfaOff: "多要素認証は未設定",
  preferences: "設定",
  preferencesCaption: "情報のお届け方法",
  security: "セキュリティ",
  securityCaption: "このアカウントのサインイン保護",
  sessions: "有効なセッション",
  sessionsCaption: "現在サインインしている端末",
  statementDelivery: "明細書の配信",
  language: "言語",
  baseCurrency: "基準通貨",
  timezone: "タイムゾーン",
  password: "パスワード",
  passwordValue: "登録時に設定済み",
  mfa: "多要素認証",
  trustedDevices: "信頼済み端末",
  loginAlerts: "ログイン通知",
  change: "変更",
  manage: "管理",
  review: "確認",
  configure: "設定する",
  currentSession: "現在のセッション · {detail}",
  deliveryInboxEmail: "ポータルの受信箱とメール",
  deliveryInbox: "ポータルの受信箱のみ",
  deliveryEmail: "メールのみ",
  alertsEnabled: "新しい端末で有効",
  enabled: "有効",
  notConfigured: "未設定",
  preferenceTitle: "設定",
  preferenceCaption: "言語とご連絡方法。変更はすぐに反映されます。",
  preferenceLanguage: "優先言語",
  preferenceContact: "希望する連絡方法",
  languageNames: {
    en: "英語",
    zh: "中国語（簡体字）",
    ja: "日本語",
    es: "スペイン語"
  },
  savePreferences: "設定を保存",
  savingPreferences: "保存中…",
  savedPreferences: "設定を更新しました。",
  errorPreferences: "設定を保存できませんでした。もう一度お試しください。",
  contactSecureMessage: "セキュアメッセージ",
  contactEmail: "メール",
  contactPhone: "電話",
  deviceLine: "端末",
  signedInLine: "サインイン",
  addressLine: "セッション IP",
  currentDevice: "この端末",
  signOut: "サインアウト",
  unknownBrowser: "ブラウザ",
  unknownPlatform: "不明",
  trustedDevicesNote:
    "信頼済みとして登録されているのはこのブラウザのみです。「この端末を記憶する」でサインインすると他の端末が追加されます。ここで削除すると、次回サインイン時にパスワードの再入力が必要になります。",
  settingsFootnote:
    "セッション情報はセキュリティ審査のために記録されます。見覚えのない項目はセキュアメッセージで専任サポートにお知らせください。",
  deliveryHeading: "配信と表示",
  deliveryCaption: "明細書の配信方法と、金額に使用する通貨・タイムゾーン",
  deliveryManageNote:
    "明細書の配信、基準通貨、タイムゾーンはサービス契約の一部です。変更はセキュアメッセージで専任サポートにご依頼ください。",
  securityRowDetail: "{label} の変更は、専任サポートの確認後に反映されます。",
  securityRowNote: "セキュアメッセージをお送りください。次の手順をご案内します。",
  trustedDevicesValue: "1 台の端末 · このブラウザ"
};

const esSettings: ClientCopy["settings"] = {
  eyebrow: "Portal del cliente · Ajustes",
  title: "Ajustes",
  subtitle: "Preferencias de entrega y seguridad de la cuenta {clientNumber}.",
  mfaEnabled: "MFA activado",
  mfaOff: "MFA no configurado",
  preferences: "Preferencias",
  preferencesCaption: "Cómo se le entrega la información",
  security: "Seguridad",
  securityCaption: "Protección de acceso de esta cuenta",
  sessions: "Sesiones activas",
  sessionsCaption: "Dispositivos con sesión iniciada",
  statementDelivery: "Entrega de extractos",
  language: "Idioma",
  baseCurrency: "Divisa base",
  timezone: "Zona horaria",
  password: "Contraseña",
  passwordValue: "Último cambio en el registro",
  mfa: "Autenticación multifactor",
  trustedDevices: "Dispositivos de confianza",
  loginAlerts: "Alertas de acceso",
  change: "Cambiar",
  manage: "Gestionar",
  review: "Revisar",
  configure: "Configurar",
  currentSession: "Sesión actual · {detail}",
  deliveryInboxEmail: "Bandeja del portal y correo",
  deliveryInbox: "Solo bandeja del portal",
  deliveryEmail: "Solo correo",
  alertsEnabled: "Activadas para dispositivos nuevos",
  enabled: "Activado",
  notConfigured: "Sin configurar",
  preferenceTitle: "Preferencias",
  preferenceCaption: "Idioma y canal por el que nos comunicamos con usted. Los cambios se aplican de inmediato.",
  preferenceLanguage: "Idioma preferido",
  preferenceContact: "Contacto preferido",
  languageNames: {
    en: "Inglés",
    zh: "Chino (simplificado)",
    ja: "Japonés",
    es: "Español"
  },
  savePreferences: "Guardar preferencias",
  savingPreferences: "Guardando…",
  savedPreferences: "Preferencias actualizadas.",
  errorPreferences: "No se pudo guardar la preferencia. Inténtelo de nuevo.",
  contactSecureMessage: "Mensaje seguro",
  contactEmail: "Correo electrónico",
  contactPhone: "Teléfono",
  deviceLine: "Dispositivo",
  signedInLine: "Acceso",
  addressLine: "IP de la sesión",
  currentDevice: "Este dispositivo",
  signOut: "Cerrar sesión",
  unknownBrowser: "Navegador",
  unknownPlatform: "Desconocido",
  trustedDevicesNote:
    "Solo este navegador está marcado como de confianza. Se añaden otros dispositivos al iniciar sesión con «Recordar este dispositivo»; elimínelos aquí y el siguiente acceso volverá a pedir la contraseña completa.",
  settingsFootnote:
    "Los detalles de la sesión se registran para la revisión de seguridad. Comunique cualquier cosa que no reconozca a su equipo de soporte dedicado mediante mensajes seguros.",
  deliveryHeading: "Entrega y visualización",
  deliveryCaption: "Cómo llegan los extractos y qué divisa y zona horaria se usan",
  deliveryManageNote:
    "La entrega de extractos, la divisa base y la zona horaria forman parte de su acuerdo de servicio. Solicite cambios a su equipo de soporte dedicado mediante mensajes seguros.",
  securityRowDetail: "Su equipo de soporte dedicado verifica los cambios de {label} antes de aplicarlos.",
  securityRowNote: "Envíe un mensaje seguro y le confirmaremos el siguiente paso.",
  trustedDevicesValue: "1 dispositivo · este navegador"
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
    accounts: jaAccounts,
    transactions: jaTransactions,
    notifications: jaNotifications,
    settings: jaSettings
  },
  es: {
    accounts: esAccounts,
    transactions: esTransactions,
    notifications: esNotifications,
    settings: esSettings
  }
} as Record<Locale, ClientCopy>;

export function clientFor(locale: Locale): ClientCopy {
  return clientCopy[locale] ?? clientCopy.en;
}


