import type { Locale } from "@/lib/i18n/messages/en";

/**
 * Copy for the day-to-day banking surfaces (holdings, order entry, ledger
 * actions).
 *
 * Kept beside the global catalogue rather than inside it because these strings
 * are tightly coupled to one workflow and carry interpolation placeholders that
 * only make sense together. Every locale is complete: a missing translation is a
 * type error, never a silent English fallback in the middle of a Chinese page.
 */

export type BankingCopy = {
  holdings: {
    eyebrow: string;
    title: string;
    subtitle: string;
    asOf: string;
    totalValue: string;
    todayChange: string;
    positions: string;
    /** Unit noun for the asset-class count, so "1" does not read "1 asset classes". */
    assetClasses: string;
    assetClassOne: string;
    assetClassMany: string;
    movers: string;
    bestPerformer: string;
    unrealised: string;
    againstCost: string;
    noPositions: string;
    register: string;
    registerCaption: string;
    total: string;
    instrument: string;
    assetClass: string;
    quantity: string;
    price: string;
    marketValue: string;
    weight: string;
    day: string;
    trend: string;
    /** Register toolbar and extra columns. */
    costBasis: string;
    /** Column label for the base-currency translation in CSV export. */
    baseValue: string;
    search: string;
    all: string;
    clear: string;
    export: string;
    noMatch: string;
    emptyTitle: string;
    emptyBody: string;
    fundAccount: string;
    /** Shelf of tradable products above the trade ticket. */
    productsTitle: string;
    productsCaption: string;
    productsBuy: string;
    productsNote: string;
    exposure: string;
    exposureCaption: string;
    exposureEmptyTitle: string;
    exposureEmptyBody: string;
    footnote: string;
    tradingRestricted: string;
    accountsRestricted: string;
  };
  trade: {
    title: string;
    caption: string;
    side: string;
    buy: string;
    sell: string;
    account: string;
    instrument: string;
    quantity: string;
    submit: string;
    submitting: string;
    noAccount: string;
    disabled: string;
    /** Shown instead of the order form until the cash account is funded. */
    fundFirst: string;
    /** Hint next to the side selector when there is nothing to sell. */
    noPositionsSell: string;
    /** Read-back step shown before the order is sent. */
    reviewTitle: string;
    reviewCaption: string;
    confirmOrder: string;
    reviewBack: string;
    quantityRequired: string;
    buyingPower: string;
    estimate: string;
  };
  ledger: {
    errors: {
      frozen: string;
      accountsRestricted: string;
      tradingRestricted: string;
      account: string;
      recipient: string;
      amount: string;
      amountMax: string;
      recipientNotFound: string;
      sameAccount: string;
      beneficiaryCooling: string;
      beneficiaryBlocked: string;
      insufficient: string;
      currency: string;
      instrument: string;
      position: string;
      generic: string;
    };
    success: {
      transferPending: string;
      deposit: string;
      buy: string;
      sell: string;
    };
  };
  supportEntry: string;
};

export const bankingCopy: Record<Locale, BankingCopy> = {
  en: {
    holdings: {
      eyebrow: "Client portal · Holdings",
      title: "Holdings",
      subtitle: "Recorded positions with market value, weight and daily movement.",
      asOf: "Reference prices as at {date}",
      totalValue: "Total market value",
      todayChange: "{amount} ({pct}) today",
      positions: "Positions",
      assetClasses: "{count} {unit}",
      assetClassOne: "asset class",
      assetClassMany: "asset classes",
      movers: "Gainers / losers",
      bestPerformer: "Best performer {symbol}",
      unrealised: "Unrealised gain",
      againstCost: "Against cost basis",
      noPositions: "No positions held",
      register: "Position register",
      registerCaption: "Market value in instrument currency · totals in {currency}",
      total: "{value} total",
      instrument: "Instrument",
      assetClass: "Asset class",
      quantity: "Quantity",
      price: "Price",
      marketValue: "Market value",
      weight: "Weight",
      day: "Day",
      trend: "Trend",
      costBasis: "Cost basis",
      baseValue: "Base value (USD)",
      search: "Search holdings",
      all: "All",
      clear: "Clear",
      export: "Export CSV",
      noMatch: "No holdings match this filter. Adjust the search or choose another asset class.",
      emptyTitle: "No positions held",
      emptyBody: "Fund the account, then submit a first trade below. Positions and weights appear once the trade settles.",
      fundAccount: "Fund the account",
      productsTitle: "Available products",
      productsCaption: "Indicative prices — pick a product to open a buy order.",
      productsBuy: "Buy",
      productsNote: "Reference levels only; they do not stream live.",
      exposure: "Exposure by asset class",
      exposureCaption: "Share of total market value",
      exposureEmptyTitle: "No exposure to report",
      exposureEmptyBody: "Asset-class exposure appears once at least one position is held.",
      footnote: "Prices reflect the latest reference snapshot. Movements are shown for the current business day. Non-USD positions are translated at indicative rates as at {date}.",
      tradingRestricted: "Trading is restricted: {reason}",
      accountsRestricted: "Account services are restricted: {reason}"
    },
    trade: {
      title: "Place an order",
      caption: "Executed at the indicative price; the position appears in your register immediately",
      side: "Side",
      buy: "Buy",
      sell: "Sell",
      account: "Settlement account",
      instrument: "Instrument",
      quantity: "Quantity",
      submit: "Place order",
      submitting: "Placing…",
      noAccount: "Open a cash account first — orders settle from an available balance.",
      fundFirst: "Fund your cash account before placing an order — orders settle from the available balance.",
      noPositionsSell: "There is nothing to sell yet. Buy an instrument first; the sell option unlocks once a position is booked.",
      disabled: "Trading is currently restricted. Contact your relationship team.",
      reviewTitle: "Review this order",
      reviewCaption: "The order is executed at the indicative price once you confirm.",
      confirmOrder: "Confirm order",
      reviewBack: "Back",
      quantityRequired: "Enter a quantity greater than zero.",
      buyingPower: "That order needs {amount}; {available} is available.",
      estimate: "Estimated value"
    },
    ledger: {
      errors: {
        frozen: "This account is frozen.",
        accountsRestricted: "Account services are restricted. Contact your relationship team.",
        tradingRestricted: "Trading is restricted. Contact your relationship team.",
        account: "Choose an account.",
        recipient: "Enter the recipient's client number.",
        amount: "Enter an amount greater than zero.",
        amountMax: "The amount is too large.",
        recipientNotFound: "No client was found with that client number.",
        sameAccount: "You cannot transfer to your own account.",
        beneficiaryCooling: "This payee is still in its 24-hour cooling period.",
        beneficiaryBlocked: "This payee is blocked.",
        insufficient: "Your available balance is too low for this transfer.",
        currency: "The recipient's account holds a different currency.",
        instrument: "That instrument is not available.",
        position: "You do not hold that many units.",
        generic: "The request could not be completed. Please try again."
      },
      success: {
        transferPending: "Transfer submitted for approval.",
        deposit: "Deposit recorded.",
        buy: "Bought {quantity} {symbol}.",
        sell: "Sold {quantity} {symbol}."
      }
    },
    supportEntry: "Contact your support team"
  },
  zh: {
    holdings: {
      eyebrow: "客户门户 · 持仓",
      title: "持仓",
      subtitle: "已记录持仓的市值、权重与当日变动。",
      asOf: "参考价日期：{date}",
      totalValue: "持仓总市值",
      todayChange: "当日 {amount}（{pct}）",
      positions: "持仓数量",
      assetClasses: "{count} {unit}",
      assetClassOne: "个资产类别",
      assetClassMany: "个资产类别",
      movers: "上涨 / 下跌",
      bestPerformer: "表现最佳 {symbol}",
      unrealised: "未实现盈亏",
      againstCost: "相对持仓成本",
      noPositions: "暂无持仓",
      register: "持仓明细",
      registerCaption: "按标的币种计值 · 合计折算为 {currency}",
      total: "合计 {value}",
      instrument: "标的",
      assetClass: "资产类别",
      quantity: "数量",
      price: "价格",
      marketValue: "市值",
      weight: "权重",
      day: "当日",
      trend: "走势",
      costBasis: "持仓成本",
      baseValue: "折算市值（USD）",
      search: "搜索持仓",
      all: "全部",
      clear: "清除筛选",
      export: "导出 CSV",
      noMatch: "没有符合筛选条件的持仓，请调整搜索或选择其他资产类别。",
      emptyTitle: "暂无持仓",
      emptyBody: "请先为账户入资，再在下方提交首笔交易指令；成交后持仓与权重将在此显示。",
      fundAccount: "前往账户入资",
      productsTitle: "可投资产品",
      productsCaption: "参考报价，选择产品即可发起买入指令。",
      productsBuy: "买入",
      productsNote: "报价仅为参考价格，不做实时更新。",
      exposure: "资产类别敞口",
      exposureCaption: "占持仓总市值比例",
      exposureEmptyTitle: "暂无敞口",
      exposureEmptyBody: "记录首笔持仓后，此处将按资产类别展示敞口。",
      footnote: "价格按最新参考快照计值，变动为当前交易日数据；非美元持仓按 {date} 的指示性汇率折算。",
      tradingRestricted: "交易功能已限制：{reason}",
      accountsRestricted: "账户服务已限制：{reason}"
    },
    trade: {
      title: "提交交易指令",
      caption: "按参考价即时成交，持仓随即出现在持仓明细中",
      side: "方向",
      buy: "买入",
      sell: "卖出",
      account: "结算账户",
      instrument: "标的",
      quantity: "数量",
      submit: "提交指令",
      submitting: "提交中…",
      noAccount: "请先开立现金账户；交易须从可用余额结算。",
      fundFirst: "请先为现金账户入资再下单；交易须从可用余额结算。",
      noPositionsSell: "当前没有可卖出的持仓。买入后即可选择卖出。",
      disabled: "交易功能当前受限，请联系您的客户顾问团队。",
      reviewTitle: "确认交易指令",
      reviewCaption: "确认后按参考价即时成交。",
      confirmOrder: "确认下单",
      reviewBack: "返回",
      quantityRequired: "请输入大于零的数量。",
      buyingPower: "该指令需 {amount}，当前可用 {available}。",
      estimate: "预计金额"
    },
    ledger: {
      errors: {
        frozen: "该账户已冻结。",
        accountsRestricted: "账户服务已限制，请联系您的客户顾问团队。",
        tradingRestricted: "交易功能已限制，请联系您的客户顾问团队。",
        account: "请选择账户。",
        recipient: "请输入收款方客户号。",
        amount: "请输入大于零的金额。",
        amountMax: "金额超出单笔上限。",
        recipientNotFound: "未找到该客户号对应的收款方。",
        sameAccount: "不能向本人账户转账。",
        beneficiaryCooling: "该收款地址仍在 24 小时冷静期内。",
        beneficiaryBlocked: "该收款地址已停用。",
        insufficient: "可用余额不足，无法完成本次转账。",
        currency: "收款账户币种与转出账户不一致。",
        instrument: "该标的不支持交易。",
        position: "持仓数量不足。",
        generic: "请求未能完成，请稍后重试。"
      },
      success: {
        transferPending: "转账申请已提交，等待后台审批。",
        deposit: "入资已记录。",
        buy: "已买入 {quantity} {symbol}。",
        sell: "已卖出 {quantity} {symbol}。"
      }
    },
    supportEntry: "联系专属客服"
  },
  ja: {
    holdings: {
      eyebrow: "クライアントポータル · 保有銘柄",
      title: "保有銘柄",
      subtitle: "記録済みの保有銘柄の時価、ウェイト、当日変動。",
      asOf: "参考価格日：{date}",
      totalValue: "保有時価合計",
      todayChange: "当日 {amount}（{pct}）",
      positions: "保有銘柄数",
      assetClasses: "{count} {unit}",
      assetClassOne: "資産クラス",
      assetClassMany: "資産クラス",
      movers: "上昇 / 下落",
      bestPerformer: "最良銘柄 {symbol}",
      unrealised: "評価損益",
      againstCost: "取得原価比",
      noPositions: "保有銘柄なし",
      register: "保有銘柄明細",
      registerCaption: "銘柄通貨で評価 · 合計は {currency} 換算",
      total: "合計 {value}",
      instrument: "銘柄",
      assetClass: "資産クラス",
      quantity: "数量",
      price: "価格",
      marketValue: "時価",
      weight: "ウェイト",
      day: "当日",
      trend: "推移",
      costBasis: "取得原価",
      baseValue: "基準通貨換算額 (USD)",
      search: "保有銘柄を検索",
      all: "すべて",
      clear: "絞り込みを解除",
      export: "CSV 出力",
      noMatch: "条件に一致する保有銘柄はありません。検索語や資産クラスを変更してください。",
      emptyTitle: "保有銘柄なし",
      emptyBody: "口座に入金後、下のフォームから最初の取引を発注してください。約定後に保有銘柄とウェイトが表示されます。",
      fundAccount: "口座に入金",
      productsTitle: "取扱商品",
      productsCaption: "参考価格です。商品を選ぶと買付注文を開始できます。",
      productsBuy: "買付",
      productsNote: "価格は参考値であり、リアルタイム更新ではありません。",
      exposure: "資産クラス別エクスポージャー",
      exposureCaption: "保有時価合計に対する比率",
      exposureEmptyTitle: "エクスポージャーなし",
      exposureEmptyBody: "最初の保有銘柄が記録されると、資産クラス別に表示されます。",
      footnote: "価格は最新の参考スナップショットによるもので、変動は当日分です。米ドル以外は {date} 時点の参考為替レートで換算しています。",
      tradingRestricted: "取引機能が制限されています：{reason}",
      accountsRestricted: "口座サービスが制限されています：{reason}"
    },
    trade: {
      title: "注文の発注",
      caption: "参考価格で即時約定し、ポジションはすぐに明細に反映されます",
      side: "売買",
      buy: "買付",
      sell: "売却",
      account: "決済口座",
      instrument: "銘柄",
      quantity: "数量",
      submit: "注文する",
      submitting: "発注中…",
      noAccount: "先に現金口座を開設してください。注文は可用残高から決済されます。",
      fundFirst: "注文前に現金口座へ入金してください。注文は可用残高から決済されます。",
      noPositionsSell: "売却できるポジションがありません。まず買い付けてください。",
      disabled: "取引機能は現在制限されています。担当チームまでご連絡ください。",
      reviewTitle: "注文内容の確認",
      reviewCaption: "確認後、参考価格で約定します。",
      confirmOrder: "注文を確定",
      reviewBack: "戻る",
      quantityRequired: "0 より大きい数量を入力してください。",
      buyingPower: "この注文には {amount} が必要です。利用可能額は {available} です。",
      estimate: "概算金額"
    },
    ledger: {
      errors: {
        frozen: "この口座は凍結されています。",
        accountsRestricted: "口座サービスが制限されています。担当チームまでご連絡ください。",
        tradingRestricted: "取引機能が制限されています。担当チームまでご連絡ください。",
        account: "口座を選択してください。",
        recipient: "受取人のお客さま番号を入力してください。",
        amount: "0 より大きい金額を入力してください。",
        amountMax: "金額が上限を超えています。",
        recipientNotFound: "そのお客さま番号の受取人が見つかりません。",
        sameAccount: "ご自身の口座には送金できません。",
        beneficiaryCooling: "この振込先はまだ 24 時間のクーリング期間中です。",
        beneficiaryBlocked: "この振込先はブロックされています。",
        insufficient: "可用残高が不足しています。",
        currency: "受取口座の通貨が送金口座と一致しません。",
        instrument: "この銘柄は取引できません。",
        position: "保有数量が不足しています。",
        generic: "処理を完了できませんでした。しばらくしてから再度お試しください。"
      },
      success: {
        transferPending: "送金申請を提出しました。承認待ちです。",
        deposit: "入金を記録しました。",
        buy: "{symbol} を {quantity} 買い付けました。",
        sell: "{symbol} を {quantity} 売却しました。"
      }
    },
    supportEntry: "担当サポートへ連絡"
  },
  es: {
    holdings: {
      eyebrow: "Portal de clientes · Posiciones",
      title: "Posiciones",
      subtitle: "Posiciones registradas con valor de mercado, peso y variación diaria.",
      asOf: "Precios de referencia a {date}",
      totalValue: "Valor de mercado total",
      todayChange: "{amount} ({pct}) hoy",
      positions: "Posiciones",
      assetClasses: "{count} {unit}",
      assetClassOne: "clase de activo",
      assetClassMany: "clases de activo",
      movers: "Subidas / bajadas",
      bestPerformer: "Mejor valor {symbol}",
      unrealised: "Plusvalía latente",
      againstCost: "Sobre coste de adquisición",
      noPositions: "Sin posiciones",
      register: "Registro de posiciones",
      registerCaption: "Valor de mercado en divisa del instrumento · total en {currency}",
      total: "{value} total",
      instrument: "Instrumento",
      assetClass: "Clase de activo",
      quantity: "Cantidad",
      price: "Precio",
      marketValue: "Valor de mercado",
      weight: "Peso",
      day: "Día",
      trend: "Tendencia",
      costBasis: "Coste de adquisición",
      baseValue: "Valor en divisa base (USD)",
      search: "Buscar posiciones",
      all: "Todas",
      clear: "Quitar filtros",
      export: "Exportar CSV",
      noMatch: "Ninguna posición coincide con este filtro. Ajuste la búsqueda o elija otra clase de activo.",
      emptyTitle: "Sin posiciones",
      emptyBody: "Ingrese fondos y envíe la primera orden. Las posiciones y los pesos aparecerán al liquidarse.",
      fundAccount: "Ingresar fondos",
      productsTitle: "Productos disponibles",
      productsCaption: "Precios de referencia: elige un producto para abrir una orden de compra.",
      productsBuy: "Comprar",
      productsNote: "Niveles indicativos, sin actualización en tiempo real.",
      exposure: "Exposición por clase de activo",
      exposureCaption: "Porcentaje del valor de mercado total",
      exposureEmptyTitle: "Sin exposición",
      exposureEmptyBody: "La exposición por clase aparecerá al registrar la primera posición.",
      footnote: "Los precios reflejan la última instantánea de referencia; la variación corresponde al día en curso. Las posiciones que no están en USD se convierten a tipos indicativos a {date}.",
      tradingRestricted: "Negociación restringida: {reason}",
      accountsRestricted: "Servicios de cuenta restringidos: {reason}"
    },
    trade: {
      title: "Enviar una orden",
      caption: "Ejecución al precio indicativo; la posición aparece de inmediato en el registro",
      side: "Sentido",
      buy: "Compra",
      sell: "Venta",
      account: "Cuenta de liquidación",
      instrument: "Instrumento",
      quantity: "Cantidad",
      submit: "Enviar orden",
      submitting: "Enviando…",
      noAccount: "Abra primero una cuenta de efectivo; las órdenes se liquidan con el saldo disponible.",
      fundFirst: "Ingrese fondos en su cuenta de efectivo antes de operar; las órdenes se liquidan con el saldo disponible.",
      noPositionsSell: "Aún no hay posiciones que vender. Compre un instrumento primero.",
      disabled: "La negociación está restringida. Contacte con su equipo de relación.",
      reviewTitle: "Revise esta orden",
      reviewCaption: "La orden se ejecuta al precio indicativo cuando confirme.",
      confirmOrder: "Confirmar orden",
      reviewBack: "Volver",
      quantityRequired: "Introduzca una cantidad mayor que cero.",
      buyingPower: "La orden requiere {amount}; hay {available} disponibles.",
      estimate: "Valor estimado"
    },
    ledger: {
      errors: {
        frozen: "Esta cuenta está bloqueada.",
        accountsRestricted: "Los servicios de cuenta están restringidos. Contacte con su equipo de relación.",
        tradingRestricted: "La negociación está restringida. Contacte con su equipo de relación.",
        account: "Seleccione una cuenta.",
        recipient: "Introduzca el número de cliente del beneficiario.",
        amount: "Introduzca un importe mayor que cero.",
        amountMax: "El importe supera el límite por operación.",
        recipientNotFound: "No se encontró ningún cliente con ese número.",
        sameAccount: "No puede transferir a su propia cuenta.",
        beneficiaryCooling: "Este destinatario sigue en el periodo de enfriamiento de 24 horas.",
        beneficiaryBlocked: "Este destinatario está bloqueado.",
        insufficient: "El saldo disponible es insuficiente.",
        currency: "La cuenta de destino tiene otra divisa.",
        instrument: "Ese instrumento no está disponible.",
        position: "No dispone de tantas unidades.",
        generic: "No se pudo completar la solicitud. Inténtelo de nuevo."
      },
      success: {
        transferPending: "Transferencia enviada para aprobación.",
        deposit: "Ingreso registrado.",
        buy: "Comprados {quantity} {symbol}.",
        sell: "Vendidos {quantity} {symbol}."
      }
    },
    supportEntry: "Contactar con soporte"
  }
};

export function bankingFor(locale: Locale): BankingCopy {
  return bankingCopy[locale] ?? bankingCopy.en;
}
