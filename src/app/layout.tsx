import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "瑞穗银行 · Mizuho Bank Wealth Management",
  description: "瑞穗银行财富管理平台：组合总览、账户与持仓、报表对账及合规审查。",
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
