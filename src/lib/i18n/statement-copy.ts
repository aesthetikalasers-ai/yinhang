/** Copy for the statement archive and the generated PDF. */
export type StatementCopy = {
  title: string;
  intro: string;
  generateTitle: string;
  monthLabel: string;
  generate: string;
  generating: string;
  generated: string;
  listTitle: string;
  empty: string;
  period: string;
  entries: string;
  download: string;
  noActivity: string;
  errors: Record<string, string>;
  pdf: {
    title: string;
    period: string;
    client: string;
    generated: string;
    date: string;
    description: string;
    account: string;
    amount: string;
    balance: string;
    summary: string;
    opening: string;
    closing: string;
    entries: string;
    page: string;
  };
};

const en: StatementCopy = {
  title: "Statements",
  intro: "Generate a PDF statement for a closed month. Balances are derived from the ledger postings.",
  generateTitle: "Generate a statement",
  monthLabel: "Month",
  generate: "Generate",
  generating: "Generating…",
  generated: "Statement generated.",
  listTitle: "Your statements",
  empty: "No statements generated yet.",
  period: "Period",
  entries: "Entries",
  download: "Download",
  noActivity: "No movements in this period.",
  errors: {
    INVALID_PERIOD: "Choose a completed month.",
    REQUIRES_DATABASE: "Statements require a database-backed deployment.",
    GENERIC: "Could not generate the statement. Please try again."
  },
  pdf: {
    title: "Account statement",
    period: "Period",
    client: "Client",
    generated: "Generated",
    date: "Date",
    description: "Description",
    account: "Account",
    amount: "Amount",
    balance: "Balance",
    summary: "Summary",
    opening: "Opening",
    closing: "Closing",
    entries: "Entries",
    page: "Page"
  }
};

const zh: StatementCopy = {
  title: "对账单",
  intro: "为已结束的月份生成 PDF 对账单，余额由账本分录推导。",
  generateTitle: "生成对账单",
  monthLabel: "月份",
  generate: "生成",
  generating: "生成中…",
  generated: "对账单已生成。",
  listTitle: "已生成对账单",
  empty: "尚未生成对账单。",
  period: "期间",
  entries: "笔数",
  download: "下载",
  noActivity: "本期无交易。",
  errors: {
    INVALID_PERIOD: "请选择一个已结束的月份。",
    REQUIRES_DATABASE: "对账单功能需要数据库支持。",
    GENERIC: "生成失败，请重试。"
  },
  pdf: {
    title: "账户对账单",
    period: "期间",
    client: "客户",
    generated: "生成时间",
    date: "日期",
    description: "摘要",
    account: "账户",
    amount: "金额",
    balance: "余额",
    summary: "汇总",
    opening: "期初",
    closing: "期末",
    entries: "笔数",
    page: "页"
  }
};

const ja: StatementCopy = {
  title: "取引明細書",
  intro: "締められた月の PDF 明細書を生成します。残高は元帳の仕訳から算出されます。",
  generateTitle: "明細書を生成",
  monthLabel: "月",
  generate: "生成",
  generating: "生成中…",
  generated: "明細書を生成しました。",
  listTitle: "生成済み明細書",
  empty: "まだ明細書がありません。",
  period: "期間",
  entries: "件数",
  download: "ダウンロード",
  noActivity: "この期間の取引はありません。",
  errors: {
    INVALID_PERIOD: "終了した月を選択してください。",
    REQUIRES_DATABASE: "明細書にはデータベースが必要です。",
    GENERIC: "生成に失敗しました。もう一度お試しください。"
  },
  pdf: {
    title: "口座取引明細書",
    period: "期間",
    client: "お客様",
    generated: "生成日時",
    date: "日付",
    description: "摘要",
    account: "口座",
    amount: "金額",
    balance: "残高",
    summary: "概要",
    opening: "期首",
    closing: "期末",
    entries: "件数",
    page: "ページ"
  }
};

const es: StatementCopy = {
  title: "Extractos",
  intro: "Genere un extracto PDF de un mes cerrado. Los saldos se derivan de los asientos del libro.",
  generateTitle: "Generar extracto",
  monthLabel: "Mes",
  generate: "Generar",
  generating: "Generando…",
  generated: "Extracto generado.",
  listTitle: "Sus extractos",
  empty: "Todavía no hay extractos.",
  period: "Periodo",
  entries: "Asientos",
  download: "Descargar",
  noActivity: "Sin movimientos en este periodo.",
  errors: {
    INVALID_PERIOD: "Elija un mes ya cerrado.",
    REQUIRES_DATABASE: "Los extractos requieren base de datos.",
    GENERIC: "No se pudo generar el extracto. Inténtelo de nuevo."
  },
  pdf: {
    title: "Extracto de cuenta",
    period: "Periodo",
    client: "Cliente",
    generated: "Generado",
    date: "Fecha",
    description: "Descripción",
    account: "Cuenta",
    amount: "Importe",
    balance: "Saldo",
    summary: "Resumen",
    opening: "Inicial",
    closing: "Final",
    entries: "Asientos",
    page: "Página"
  }
};

const COPIES: Record<string, StatementCopy> = { en, zh, ja, es };

export function statementCopyFor(locale: string): StatementCopy {
  return COPIES[locale] ?? en;
}
