import type { Locale } from "@/lib/i18n/messages/en";

/**
 * Localise the standard transaction descriptions produced by the ledger.
 * Free-text references entered by a client are left untouched.
 */

const EXACT: Record<string, Record<Locale, string>> = {
  "Opening deposit": {
    en: "Opening deposit",
    zh: "开户入资",
    ja: "口座開設入金",
    es: "Ingreso inicial"
  },
  "Incoming transfer": {
    en: "Incoming transfer",
    zh: "转入资金",
    ja: "振込入金",
    es: "Transferencia recibida"
  },
  "Cash deposit": {
    en: "Cash deposit",
    zh: "现金存入",
    ja: "現金預入",
    es: "Ingreso en efectivo"
  },
  "Cash withdrawal": {
    en: "Cash withdrawal",
    zh: "现金取出",
    ja: "現金引出",
    es: "Retirada en efectivo"
  },
  "Management fee": {
    en: "Management fee",
    zh: "账户管理费",
    ja: "管理手数料",
    es: "Comisión de gestión"
  },
  "Rent share": {
    en: "Rent share",
    zh: "租金分摊",
    ja: "家賃の按分",
    es: "Cuota de alquiler"
  },
  "Custody fee": {
    en: "Custody fee",
    zh: "托管费",
    ja: "保管手数料",
    es: "Comisión de custodia"
  }
};

const PREFIXES: Array<{ prefix: string; value: Record<Locale, string> }> = [
  {
    prefix: "Purchase — ",
    value: { en: "Purchase — ", zh: "买入 — ", ja: "買付 — ", es: "Compra — " }
  },
  {
    prefix: "Sale — ",
    value: { en: "Sale — ", zh: "卖出 — ", ja: "売却 — ", es: "Venta — " }
  },
  {
    prefix: "Transfer to ",
    value: { en: "Transfer to ", zh: "转出至 ", ja: "振込先 ", es: "Transferencia a " }
  },
  {
    prefix: "Transfer from ",
    value: { en: "Transfer from ", zh: "转入自 ", ja: "振込元 ", es: "Transferencia de " }
  }
];

export function translateTransactionDescription(description: string, locale: Locale): string {
  const exact = EXACT[description];
  if (exact) return exact[locale] ?? exact.en;

  for (const { prefix, value } of PREFIXES) {
    if (description.startsWith(prefix)) {
      return `${value[locale] ?? value.en}${description.slice(prefix.length)}`;
    }
  }
  return description;
}
