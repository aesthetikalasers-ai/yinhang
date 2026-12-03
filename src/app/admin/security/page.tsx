import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import QRCode from "qrcode";
import { BrandLockup } from "@/components/brand-logo";
import {
  OperatorTotpDisableForm,
  OperatorTotpSetupForm
} from "@/components/admin/operator-mfa-forms";
import { operatorSignOut } from "@/lib/operator/actions";
import { beginOperatorTotpEnrollment } from "@/lib/operator/mfa-actions";
import { getOperator } from "@/lib/operator/current";
import { otpauthUri } from "@/lib/auth/totp";
import { isDatabaseConfigured } from "@/lib/db";
import { countUnusedRecoveryCodes, getActiveMfa, getPendingMfa } from "@/lib/mfa/store";

export const metadata: Metadata = {
  title: "运营安全设置",
  robots: { index: false, follow: false }
};

const MESSAGES: Record<string, string> = {
  unavailable: "两步验证需要数据库后端。",
  enabled: "两步验证已启用。"
};

export default async function AdminSecurityPage({
  searchParams
}: {
  searchParams: Promise<{ setup?: string; error?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const params = await searchParams;
  const database = isDatabaseConfigured();
  const active = database ? await getActiveMfa(operator.id, "operator").catch(() => null) : null;
  const pending =
    database && params.setup
      ? await getPendingMfa(operator.id, params.setup, "operator").catch(() => null)
      : null;
  const remaining = active ? await countUnusedRecoveryCodes(operator.id, "operator").catch(() => 0) : 0;

  const uri = pending ? otpauthUri({ secret: pending.secret, account: operator.email, issuer: "Private Bank Ops" }) : null;
  const qr = uri ? await QRCode.toDataURL(uri, { margin: 1, width: 220 }) : null;

  return (
    <main className="admin-shell">
      <header className="admin-bar">
        <div className="admin-auth-brand">
          <BrandLockup caption="运营控制台" height={38} />
        </div>
        <div className="admin-bar-right">
          <Link className="row-action" href="/admin">返回控制台</Link>
          <span className="admin-operator">
            <strong>{operator.displayName}</strong>
            <small>{operator.email}</small>
          </span>
          <form action={operatorSignOut}>
            <button className="sign-out" type="submit">退出登录</button>
          </form>
        </div>
      </header>

      <div className="page-heading">
        <div>
          <div className="eyebrow">账户安全</div>
          <h1 className="page-title">两步验证</h1>
          <p className="page-subtitle">运营账号拥有最高权限，建议始终启用。</p>
        </div>
      </div>

      {params.error && MESSAGES[params.error] && (
        <p className="admin-alert" role="alert">{MESSAGES[params.error]}</p>
      )}

      {!database && <p className="ledger-empty ledger-pad">两步验证需要数据库后端。</p>}

      {database && pending && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">设置身份验证器</h2>
              <p className="section-caption">扫描二维码，然后输入应用中显示的六位验证码。</p>
            </div>
          </div>
          <div className="panel-body mfa-setup">
            {qr && (
              /* A data URL generated per request: next/image cannot optimise it. */
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt="" width={220} height={220} className="mfa-qr" />
            )}
            <div>
              <p className="section-caption">或手动输入此密钥：</p>
              <p><code className="mfa-secret">{pending.secret}</code></p>
              <OperatorTotpSetupForm methodId={pending.id} />
            </div>
          </div>
        </section>
      )}

      {database && !pending && active && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">两步验证已启用</h2>
              <p className="section-caption">剩余可用恢复码：{remaining}</p>
            </div>
          </div>
          <div className="panel-body">
            <OperatorTotpDisableForm />
          </div>
        </section>
      )}

      {database && !pending && !active && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">两步验证未启用</h2>
              <p className="section-caption">使用身份验证器在登录时增加第二道校验。</p>
            </div>
          </div>
          <div className="panel-body">
            <form action={beginOperatorTotpEnrollment}>
              <button className="primary-action" type="submit">设置身份验证器</button>
            </form>
          </div>
        </section>
      )}
    </main>
  );
}