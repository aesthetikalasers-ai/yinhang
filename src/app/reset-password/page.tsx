import Link from "next/link";
import type { Metadata } from "next";
import { BrandLockup } from "@/components/brand-logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ResetPasswordForm } from "@/components/auth/password-forms";
import { getI18n } from "@/lib/i18n";
import { passwordCopyFor } from "@/lib/i18n/password-copy";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  return { title: passwordCopyFor(locale).reset.title };
}

export default async function ResetPasswordPage({
  searchParams
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale, t } = await getI18n();
  const copy = passwordCopyFor(locale);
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
          <h1>{copy.reset.title}</h1>
          <p>{copy.reset.intro}</p>
        </div>
        <aside className="signin-card">
          <h2>{copy.reset.title}</h2>
          <p className="signin-sub">{copy.common.rules}</p>
          {token ? (
            <ResetPasswordForm copy={copy} token={token} />
          ) : (
            <div className="signin-form">
              <p className="form-error" role="alert">{copy.reset.missingToken}</p>
              <p className="signin-help">
                <Link href="/forgot-password">{copy.forgot.submit}</Link>
              </p>
            </div>
          )}
        </aside>
      </section>
    </main>
  );
}