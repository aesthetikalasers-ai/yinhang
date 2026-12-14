import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/user";
import { BrandLockup } from "@/components/brand-logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { LoginHelp } from "@/components/support/login-help";
import { getI18n } from "@/lib/i18n";

export const metadata = { robots: { index: false, follow: false } };

export default async function SupportPage({
  searchParams
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  if (await getSessionUser()) redirect("/client/messages");

  const [{ locale, t }, { from }] = await Promise.all([getI18n(), searchParams]);
  const cameFromRegistration = from === "register";

  return (
    <main className="landing">
      <header className="landing-nav">
        <Link href="/" className="brand" style={{ padding: 0 }}>
          <BrandLockup caption={t("brand.privateBanking")} height={42} />
        </Link>
        <LocaleSwitcher locale={locale} label={t("action.language")} />
      </header>
      <LoginHelp locale={locale} />
      <nav style={{ textAlign: "center" }}>
        <Link className="secondary-action large" href={cameFromRegistration ? "/register" : "/"}>
          {t(cameFromRegistration ? "register.signUp.title" : "auth.signIn.title")}
        </Link>
      </nav>
    </main>
  );
}
