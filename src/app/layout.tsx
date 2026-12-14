import type { Metadata } from "next";
import { getLocale, type Locale } from "@/lib/i18n";
import { htmlLang } from "@/lib/i18n/html-lang";
// Latin text is self-hosted; CJK falls back to the platform's own high-quality
// faces. Shipping Noto Sans SC as webfont adds ~18 MB of shards for glyphs the
// operating system already renders well.
import "@fontsource-variable/inter";
import "@fontsource-variable/source-serif-4";
import "./globals.css";
import "./support-ui.css";

/**
 * Site metadata follows the reader's language, and English is the default: a
 * visitor with no language cookie sees English before choosing another locale.
 */
const SITE_META: Record<Locale, { title: string; description: string }> = {
  en: {
    title: "Mizuho Bank · Wealth Management",
    description:
      "Mizuho Bank wealth management: portfolio overview, accounts and holdings, statements, and compliance review."
  },
  zh: {
    title: "瑞穗银行 · 财富管理",
    description: "瑞穗银行财富管理平台：组合总览、账户与持仓、报表对账及合规审查。"
  },
  ja: {
    title: "みずほ銀行 · ウェルスマネジメント",
    description:
      "みずほ銀行のウェルスマネジメント：ポートフォリオ概要、口座・保有銘柄、明細書、コンプライアンス確認。"
  },
  es: {
    title: "Mizuho Bank · Gestión de patrimonios",
    description:
      "Gestión de patrimonios de Mizuho Bank: visión de la cartera, cuentas y posiciones, extractos y revisión de cumplimiento."
  }
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const meta = SITE_META[locale] ?? SITE_META.en;
  return {
    title: { default: meta.title, template: "%s · Mizuho Bank" },
    description: meta.description,
    robots: { index: false, follow: false }
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();

  return (
    <html lang={htmlLang(locale)}>
      <body>{children}</body>
    </html>
  );
}
