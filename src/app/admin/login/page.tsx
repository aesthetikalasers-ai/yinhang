import { redirect } from "next/navigation";
import { OperatorLoginForm } from "@/components/operator-login-form";
import { getOperator } from "@/lib/operator/current";

export const metadata = {
  title: "Operator console · 瑞穗银行",
  robots: { index: false, follow: false }
};

export default async function AdminLoginPage() {
  const operator = await getOperator();
  if (operator) redirect("/admin");

  return (
    <main className="admin-auth">
      <div className="admin-auth-card">
        <div className="admin-auth-brand">
          <span className="brand-mark">瑞</span>
          <span>
            <span className="brand-name block">瑞穗银行</span>
            <span className="brand-caption block">Operator console</span>
          </span>
        </div>
        <h1 className="admin-auth-title">Staff sign in</h1>
        <p className="admin-auth-sub">
          Restricted area. Client accounts can be frozen here; the reason provided is shown to the
          client on their next request.
        </p>
        <OperatorLoginForm />
        <p className="signin-help">Authorised staff only. All actions are attributable to your account.</p>
      </div>
    </main>
  );
}