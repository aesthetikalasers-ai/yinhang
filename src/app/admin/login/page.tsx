import { redirect } from "next/navigation";
import { OperatorLoginForm } from "@/components/operator-login-form";
import { getOperator } from "@/lib/operator/current";
import { BrandLockup } from "@/components/brand-logo";
import { zh } from "@/lib/i18n/messages/zh";

export const metadata = {
  title: "运营控制台 · 瑞穗银行",
  robots: { index: false, follow: false }
};

/** 后台固定中文：运营人员为单一内部角色，不需要语言切换。 */
export default async function AdminLoginPage() {
  const operator = await getOperator();
  if (operator) redirect("/admin");

  return (
    <main className="admin-auth">
      <div className="admin-auth-card">
        <div className="admin-auth-brand">
          <BrandLockup caption={zh["brand.operatorConsole"]} height={38} />
        </div>
        <h1 className="admin-auth-title">{zh["staff.title"]}</h1>
        <p className="admin-auth-sub">{zh["staff.sub"]}</p>
        <OperatorLoginForm messages={zh} />
        <p className="signin-help">{zh["staff.help"]}</p>
      </div>
    </main>
  );
}
