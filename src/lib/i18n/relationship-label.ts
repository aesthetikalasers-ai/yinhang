/**
 * "March 2019" → the reader's own month name.
 *
 * Relationship start dates are stored as an English month/year string; showing
 * that verbatim in a Chinese or Japanese portal is a leftover, not a label.
 */
export function relationshipLabel(value: string, locale: string): string {
  const parsed = new Date(`1 ${value}`);
  if (Number.isNaN(parsed.getTime())) return value;
  const tag = locale === "zh" ? "zh-CN" : locale === "ja" ? "ja-JP" : locale === "es" ? "es-ES" : "en-GB";
  return new Intl.DateTimeFormat(tag, { year: "numeric", month: "long" }).format(parsed);
}