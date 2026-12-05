import type { Locale } from "./messages/en";

/**
 * BCP 47 tag for `<html lang>`.
 *
 * Kept apart from `./index` because that module reads cookies: this one has to
 * stay importable from anywhere, including client components.
 */
const HTML_LANG: Record<Locale, string> = {
  en: "en-GB",
  ja: "ja-JP",
  zh: "zh-CN",
  es: "es-ES"
};

export const htmlLang = (locale: Locale): string => HTML_LANG[locale];

/**
 * Inverse of `htmlLang`, for code that only has the rendered document: an error
 * boundary is a client component, so `<html lang>` is the one locale signal it
 * can read without a request.
 */
export const localeFromHtmlLang = (tag: string | undefined): Locale => {
  const base = (tag ?? "").slice(0, 2).toLowerCase();
  return (["en", "ja", "zh", "es"] as const).find((locale) => locale === base) ?? "en";
};
