import type { Metadata } from "next";
import { getLocale } from "@/lib/i18n";
import { htmlLang } from "@/lib/i18n/html-lang";
// Latin text is self-hosted; CJK falls back to the platform's own high-quality
// faces. Shipping Noto Sans SC as webfont adds ~18 MB of shards for glyphs the
// operating system already renders well.
import "@fontsource-variable/inter";
import "@fontsource-variable/source-serif-4";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "瑞穗银行 · Mizuho Bank Wealth Management",
    template: "%s · Mizuho Bank"
  },
  description: "瑞穗银行财富管理平台：组合总览、账户与持仓、报表对账及合规审查。",
  robots: { index: false, follow: false }
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();

  return (
    <html lang={htmlLang(locale)}>
      <body>{children}</body>
    </html>
  );
}
