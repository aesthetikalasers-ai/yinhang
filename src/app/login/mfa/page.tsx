import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { BrandLockup } from "@/components/brand-logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { MfaChallengeForm } from "@/components/auth/mfa-forms";
import { readMfaChallenge } from "@/lib/auth/mfa-challenge";
import { getI18n } from "@/lib/i18n";
import { mfaCopyFor } from "@/lib/i18n/mfa-copy";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  return { title: mfaCopyFor(locale).title };
}

export default async function MfaChallengePage() {
  const challenge = await readMfaChallenge();
  if (!challenge) redirect("/");

  const { locale, t } = await getI18n();
  const copy = mfaCopyFor(locale);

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
          <h1>{copy.loginTitle}</h1>
          <p>{copy.loginIntro}</p>
        </div>
        <aside className="signin-card">
          <h2>{copy.loginTitle}</h2>
          <p className="signin-sub">{copy.loginIntro}</p>
          <MfaChallengeForm copy={copy} />
          <p className="signin-help">
            <Link href="/">{copy.back}</Link>
          </p>
        </aside>
      </section>
    </main>
  );
}