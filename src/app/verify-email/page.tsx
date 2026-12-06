import Link from "next/link";
import type { Metadata } from "next";
import { BrandLockup } from "@/components/brand-logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ResendVerificationForm, VerifyEmailForm } from "@/components/auth/verify-forms";
import { getI18n } from "@/lib/i18n";
import { verifyCopyFor } from "@/lib/i18n/verify-copy";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  return { title: verifyCopyFor(locale).title };
}

export default async function VerifyEmailPage({
  searchParams
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale, t } = await getI18n();
  const copy = verifyCopyFor(locale);
  const { token } = await searchParams;

  return (
    <main className="landing">
      <header className="landing-nav">
        <Link href="/" className="brand" style={{ padding: 0 }}>
          <BrandLockup caption={t("brand.privateBanking")} height={42} />
        </Link>
        <LocaleSwitcher locale={locale} label={t("action.language")} />
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="eyebrow">{t("brand.privateBanking")}</span>
          <h1>{copy.title}</h1>
          <p>{copy.body}</p>
        </div>
        <aside className="signin-card">
          <h2>{copy.title}</h2>
          {token ? (
            <VerifyEmailForm copy={copy} token={token} />
          ) : (
            <p className="signin-help">{copy.body}</p>
          )}
          <ResendVerificationForm copy={copy} />
        </aside>
      </section>
    </main>
  );
}