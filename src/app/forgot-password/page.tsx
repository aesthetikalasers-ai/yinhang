import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { BrandLockup } from "@/components/brand-logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ForgotPasswordForm } from "@/components/auth/password-forms";
import { getSessionUser } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n";
import { passwordCopyFor } from "@/lib/i18n/password-copy";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  return { title: passwordCopyFor(locale).forgot.title };
}

export default async function ForgotPasswordPage() {
  const user = await getSessionUser();
  if (user) redirect("/client");

  const { locale, t } = await getI18n();
  const copy = passwordCopyFor(locale);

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
          <h1>{copy.forgot.title}</h1>
          <p>{copy.forgot.intro}</p>
        </div>
        <aside className="signin-card">
          <h2>{copy.forgot.cardTitle}</h2>
          <p className="signin-sub">{copy.forgot.formHint}</p>
          <ForgotPasswordForm copy={copy} supportEmail={process.env.SUPPORT_EMAIL?.trim() || undefined} />
        </aside>
      </section>
    </main>
  );
}