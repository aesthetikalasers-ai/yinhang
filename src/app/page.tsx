import { LoginHelpLink } from "@/components/support/login-help";
import { redirect } from "next/navigation";
import { ShieldCheck, PieChart, FileText, Users, Lock } from "lucide-react";
import { SignInForm } from "@/components/auth-forms";
import { BrandLockup } from "@/components/brand-logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { getSessionUser } from "@/lib/auth/user";
import { isConnectionError } from "@/lib/db";
import { getI18n } from "@/lib/i18n";

export default async function HomePage() {
  // A signed-in visitor is sent straight to the portal. If the database is
  // briefly unreachable the landing page still has to render: it is the page
  // that gets reloaded when something goes wrong, so it must never be the one
  // that shows the error screen.
  let user = null;
  try {
    user = await getSessionUser();
  } catch (error) {
    if (!isConnectionError(error)) throw error;
    console.error("[landing] session lookup skipped, database unreachable");
  }
  if (user) redirect("/client");

  const { locale, messages, t } = await getI18n();

  const capabilities = [
    { icon: PieChart, title: t("landing.cap1.title"), copy: t("landing.cap1.copy") },
    { icon: FileText, title: t("landing.cap2.title"), copy: t("landing.cap2.copy") },
    { icon: ShieldCheck, title: t("landing.cap3.title"), copy: t("landing.cap3.copy") },
    { icon: Users, title: t("landing.cap4.title"), copy: t("landing.cap4.copy") }
  ];

  return (
    <main className="landing">
      <header className="landing-nav">
        <div className="brand" style={{ padding: 0 }}>
          <BrandLockup caption={t("brand.privateBanking")} height={42} />
        </div>
        <LocaleSwitcher locale={locale} label={t("action.language")} />
        <LoginHelpLink locale={locale} location="header" />
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="eyebrow">{t("landing.eyebrow")}</span>
          <h1>{t("landing.title")}</h1>
          <p>{t("landing.body")}</p>
          <ul className="landing-assurance">
            <li><Lock size={13} aria-hidden="true" /> {t("landing.assurance.mfa")}</li>
            <li><ShieldCheck size={13} aria-hidden="true" /> {t("landing.assurance.archive")}</li>
          </ul>
        </div>

        <aside className="signin-card">
          <h2>{t("auth.signIn.title")}</h2>
          <p className="signin-sub">{t("auth.signIn.sub")}</p>
          <SignInForm messages={messages} />
          <LoginHelpLink locale={locale} />
        </aside>
      </section>

      <section className="landing-capabilities">
        {capabilities.map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.title} className="panel landing-capability">
              <span className="shortcut-icon"><Icon size={18} aria-hidden="true" /></span>
              <h2>{item.title}</h2>
              <p>{item.copy}</p>
            </article>
          );
        })}
      </section>

      <footer className="landing-footer">
        <span>{t("landing.footer.left")}</span>
        <span>{t("landing.footer.right")}</span>
      </footer>
    </main>
  );
}

