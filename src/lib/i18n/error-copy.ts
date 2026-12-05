import type { Locale } from "./messages/en";
import { localeFromHtmlLang } from "./html-lang";

/**
 * Copy for the error boundaries.
 *
 * These screens are the one place the portal falls back to English even for a
 * Chinese reader, so the strings live here rather than being inlined. The module
 * deliberately imports nothing from `./index`: that reads cookies and cannot be
 * pulled into a client component.
 */
export type ErrorCopy = {
  brandCaption: string;
  title: string;
  body: string;
  retry: string;
  backOverview: string;
  backSignIn: string;
  /** Prefix before the support reference code. */
  reference: string;
};

const en: ErrorCopy = {
  brandCaption: "Private wealth",
  title: "We could not load this page.",
  body: "Your positions, balances and instructions are unaffected — nothing was changed. Retry the page, or return to the overview. If the problem continues, contact your relationship team through secure messages.",
  retry: "Try again",
  backOverview: "Back to overview",
  backSignIn: "Back to sign in",
  reference: "Reference for support:"
};

const zh: ErrorCopy = {
  brandCaption: "私人财富",
  title: "页面暂时无法加载。",
  body: "您的持仓、余额与交易指令均未受影响，账户没有任何变更。请重试，或返回总览。若问题持续，请通过安全消息联系您的客户团队。",
  retry: "重试",
  backOverview: "返回总览",
  backSignIn: "返回登录",
  reference: "客服查询编号："
};

const ja: ErrorCopy = {
  brandCaption: "プライベートウェルス",
  title: "ページを読み込めませんでした。",
  body: "お客さまの保有資産・残高・ご注文には影響ありません。変更は行われていません。再試行するか、概要にお戻りください。解決しない場合は、セキュアメッセージで担当チームまでご連絡ください。",
  retry: "再試行",
  backOverview: "概要に戻る",
  backSignIn: "ログインに戻る",
  reference: "サポート照会番号："
};

const es: ErrorCopy = {
  brandCaption: "Banca privada",
  title: "No hemos podido cargar esta página.",
  body: "Sus posiciones, saldos e instrucciones no se han visto afectados: no se ha modificado nada. Reintente la página o vuelva al resumen. Si el problema persiste, escriba a su equipo mediante los mensajes seguros.",
  retry: "Reintentar",
  backOverview: "Volver al resumen",
  backSignIn: "Volver al inicio de sesión",
  reference: "Referencia para soporte:"
};

const COPIES: Record<Locale, ErrorCopy> = { en, zh, ja, es };

export function errorCopyFor(locale: Locale): ErrorCopy {
  return COPIES[locale] ?? en;
}

/**
 * Safe during a client render; falls back to English on the server. The root
 * `<html lang>` is rendered from the locale cookie, so an error boundary can
 * recover the reader's language without another request.
 */
export function errorCopyFromDocument(): ErrorCopy {
  if (typeof document === "undefined") return en;
  return errorCopyFor(localeFromHtmlLang(document.documentElement.lang));
}
