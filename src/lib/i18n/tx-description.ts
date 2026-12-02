import type { Locale } from "@/lib/i18n/messages/en";

/**
 * Localise the standard transaction descriptions produced by the ledger.
 * Free-text references entered by a client are left untouched.
 */
export function translateTransactionDescription(description: string, locale: Locale): string {
  if (locale !== "zh") return description;

  const exact: Record<string, string> = {
    "Opening deposit": "开户入资",
    "Incoming transfer": "转入资金",
    "Cash deposit": "现金存入",
    "Cash withdrawal": "现金取出",
    "Management fee": "账户管理费"
  };
  if (exact[description]) return exact[description];

  if (description.startsWith("Purchase — ")) {
    return `买入 — ${description.slice("Purchase — ".length)}`;
  }
  if (description.startsWith("Sale — ")) {
    return `卖出 — ${description.slice("Sale — ".length)}`;
  }
  if (description.startsWith("Transfer to ")) {
    return `转出至 ${description.slice("Transfer to ".length)}`;
  }
  if (description.startsWith("Transfer from ")) {
    return `转入自 ${description.slice("Transfer from ".length)}`;
  }
  return description;
}
