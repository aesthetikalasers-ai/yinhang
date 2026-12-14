import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { RegisterForm } from "@/components/auth-forms";
import { BrandLockup } from "@/components/brand-logo";
import { LoginHelpLink } from "@/components/support/login-help";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { getSessionUser } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth.openAccount") };
}

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) redirect("/client");

  const { locale, messages, t } = await getI18n();

  return (
    <main className="landing">
      <header className="landing-nav">
        <Link href="/" className="brand" style={{ padding: 0 }}>
          <BrandLockup caption={t("brand.privateBanking")} height={42} />
        </Link>
        <LocaleSwitcher locale={locale} label={t("action.language")} />
        <LoginHelpLink locale={locale} fromRegistration location="header" />
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="eyebrow">{t("register.eyebrow")}</span>
          <h1>{t("register.title")}</h1>
          <p>{t("register.body")}</p>
          <ul className="landing-assurance">
            <li><Lock size={13} aria-hidden="true" /> {t("register.assurance.hash")}</li>
            <li><ShieldCheck size={13} aria-hidden="true" /> {t("register.assurance.session")}</li>
          </ul>
        </div>

        <aside className="signin-card">
          <h2>{t("register.signUp.title")}</h2>
          <p className="signin-sub">{t("register.signUp.sub")}</p>
          <RegisterForm messages={messages} />
          <p className="signin-help">
            {t("register.already")} <Link href="/">{t("register.signInLink")}</Link>
          </p>
          <LoginHelpLink locale={locale} fromRegistration />
        </aside>
      </section>
    </main>
  );
}
