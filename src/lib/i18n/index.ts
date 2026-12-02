/**
 * Locale resolution for server components and server actions.
 *
 * The choice lives in a cookie rather than the URL so every existing route keeps
 * working and the language follows the person across pages. Reading it during
 * the render means the HTML arrives already translated — no flash of English.
 */

import { cookies } from "next/headers";
import { defaultLocale, en, locales, type Locale, type Messages, type MessageKey } from "./messages/en";
import { ja } from "./messages/ja";
import { zh } from "./messages/zh";
import { es } from "./messages/es";
import { interpolate } from "./interpolate";

export { interpolate };

export const LOCALE_COOKIE = "pb_locale";

export const dictionaries: Record<Locale, Messages> = { en, ja, zh, es };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

export function resolveLocale(value: unknown): Locale {
  return isLocale(value) ? value : defaultLocale;
}

/** Translator bound to one locale, with English as the fallback for gaps. */
export function translatorFor(locale: Locale) {
  const primary = dictionaries[locale];
  return (key: MessageKey): string => primary[key] ?? en[key];
}

export type Translator = ReturnType<typeof translatorFor>;

export { locales, defaultLocale };
export { localeNames } from "./messages/en";
export type { Locale, Messages, MessageKey };

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return resolveLocale(store.get(LOCALE_COOKIE)?.value);
}

/** One call per page: the locale, its dictionary and a bound translator. */
export async function getI18n(): Promise<{
  locale: Locale;
  messages: Messages;
  t: Translator;
}> {
  const locale = await getLocale();
  return { locale, messages: dictionaries[locale], t: translatorFor(locale) };
}