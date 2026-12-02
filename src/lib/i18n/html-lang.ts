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
