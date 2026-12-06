import type { Locale } from "./messages/en";

/**
 * Copy for the 404 screen.
 *
 * Kept beside the error-boundary copy so an unknown address never falls back to
 * an English-only page inside a Chinese, Japanese or Spanish session.
 */
export type NotFoundCopy = {
  eyebrow: string;
  title: string;
  body: string;
  back: string;
};

const en: NotFoundCopy = {
  eyebrow: "404 · Page not found",
  title: "This page is unavailable.",
  body: "The address may be incorrect, or the page you requested is not available.",
  back: "Return to overview"
};

const zh: NotFoundCopy = {
  eyebrow: "404 · 页面未找到",
  title: "该页面暂不可用。",
  body: "地址可能有误，或您访问的页面不存在。",
  back: "返回总览"
};

const ja: NotFoundCopy = {
  eyebrow: "404 · ページが見つかりません",
  title: "このページはご利用いただけません。",
  body: "アドレスが誤っているか、リクエストされたページは存在しません。",
  back: "概要に戻る"
};

const es: NotFoundCopy = {
  eyebrow: "404 · Página no encontrada",
  title: "Esta página no está disponible.",
  body: "Es posible que la dirección sea incorrecta o que la página solicitada no exista.",
  back: "Volver al resumen"
};

const COPIES: Record<Locale, NotFoundCopy> = { en, zh, ja, es };

export function notFoundCopyFor(locale: Locale): NotFoundCopy {
  return COPIES[locale] ?? en;
}