import type { Currency } from "./client-data";

const currencySymbols: Record<Currency, string> = {
  USD: "$",
  EUR: "€",
  CHF: "CHF",
  GBP: "£"
};

export function formatMoney(value: number, currency = "USD", compact = false): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (compact) {
    if (abs >= 1_000_000_000) return `${sign}${currency} ${(abs / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `${sign}${currency} ${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${sign}${currency} ${(abs / 1_000).toFixed(1)}K`;
  }
  return `${sign}${currency} ${abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatNumber(value: number, digits = 0): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function formatPct(value: number, digits = 2): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

export function formatQty(value: number): string {
  return value.toLocaleString("en-US");
}

/** Format money with an explicit sign: +$1.2M / −$1.2M / $0.00. */
export function formatMoneySigned(
  value: number,
  currency: Currency = "USD"
): string {
  const abs = Math.abs(value);
  const suffix = abs >= 1_000_000 ? "M" : abs >= 1_000 ? "k" : "";
  const scaled = suffix ? abs / (suffix === "M" ? 1_000_000 : 1_000) : abs;
  const formatted = scaled.toLocaleString(undefined, {
    minimumFractionDigits: suffix ? 1 : 2,
    maximumFractionDigits: suffix ? 1 : 2
  });
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${currencySymbols[currency]}${formatted}${suffix}`;
}

/** Format percentage with explicit sign and one decimal: +1.2% / −0.4% / 0.0%. */
export function formatPctSigned(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(1)}%`;
}

const LOCALE_TAGS: Record<string, string> = {
  en: "en-GB",
  zh: "zh-CN",
  ja: "ja-JP",
  es: "es-ES"
};

/**
 * Locale-aware date label for valuation, FX and period captions.
 *
 * Returns an em dash rather than "Invalid Date" when a record has no date, so a
 * missing valuation can never look like a completed one.
 */
export function formatDate(value: string | Date | null | undefined, locale = "en"): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale] ?? "en-GB", {
    day: "numeric",
    month: locale === "zh" ? "long" : "short",
    year: "numeric"
  }).format(date);
}

/** Locale-aware clock label, e.g. “09:02”. */
export function formatTime(value: string | Date | null | undefined, locale = "en"): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale] ?? "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);
}

/** Inclusive period label, e.g. “1 Jan 2026 – 2 Dec 2026”. */
export function formatDateRange(start: Date, end: Date, locale = "en"): string {
  return `${formatDate(start, locale)} – ${formatDate(end, locale)}`;
}
