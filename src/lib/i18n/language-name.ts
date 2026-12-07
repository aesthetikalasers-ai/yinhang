import type { Locale } from "./messages/en";

/**
 * Language names shown inside the language picker.
 *
 * The endonym ("日本語") is useful for finding your own language, but on an
 * English page it is still Chinese/Japanese script. This table shows each
 * language in the *current interface language*, so an English page contains no
 * CJK labels, while a Chinese page shows 英语 / 中文 / 日语 / 西班牙语.
 */
const NAMES: Record<Locale, Record<Locale, string>> = {
  en: {
    en: "English",
    zh: "Chinese (Simplified)",
    ja: "Japanese",
    es: "Spanish"
  },
  zh: {
    en: "英语",
    zh: "中文（简体）",
    ja: "日语",
    es: "西班牙语"
  },
  ja: {
    en: "英語",
    zh: "中国語（簡体字）",
    ja: "日本語",
    es: "スペイン語"
  },
  es: {
    en: "Inglés",
    zh: "Chino (simplificado)",
    ja: "Japonés",
    es: "Español"
  }
};

export function languageName(target: Locale, uiLocale: Locale): string {
  return NAMES[uiLocale]?.[target] ?? NAMES.en[target];
}