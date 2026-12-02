import { redirect } from "next/navigation";
import { OperatorLoginForm } from "@/components/operator-login-form";
import { getOperator } from "@/lib/operator/current";
import { BrandLockup } from "@/components/brand-logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { getI18n } from "@/lib/i18n";

export const metadata = {
  title: "Operator console · Mizuho Bank",
  robots: { index: false, follow: false }
};

export default async function AdminLoginPage() {
  const operator = await getOperator();
  if (operator) redirect("/admin");

  const { locale, messages, t } = await getI18n();

  return (
    <main className="admin-auth">
      <div className="admin-auth-card">
        <div className="admin-auth-brand">
          <BrandLockup caption={t("brand.operatorConsole")} height={38} />
        </div>
        <h1 className="admin-auth-title">{t("staff.title")}</h1>
        <p className="admin-auth-sub">{t("staff.sub")}</p>
        <OperatorLoginForm messages={messages} />
        <p className="signin-help">{t("staff.help")}</p>
        <div className="admin-auth-locale">
          <LocaleSwitcher locale={locale} label={t("action.language")} />
        </div>
      </div>
    </main>
  );
}