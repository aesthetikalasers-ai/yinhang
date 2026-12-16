import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { BrandLockup } from "@/components/brand-logo";
import { openClientAccount, operatorSignOut } from "@/lib/operator/actions";
import { getOperator } from "@/lib/operator/current";

export const metadata: Metadata = {
  title: "新建客户",
  robots: { index: false, follow: false }
};

const ERROR_MESSAGES: Record<string, string> = {
  name: "必须填写客户姓名（至少 2 个字符）。",
  email: "请输入有效的电子邮箱。",
  taken: "该邮箱或姓名已被其他客户使用。",
  mismatch: "两次输入的密码不一致。",
  too_short: "密码至少需要 10 个字符。",
  too_long: "密码不能超过 128 个字符。",
  contains_identity: "密码中不能包含邮箱地址或姓名。",
  same_as_current: "请设置一个新的密码。",
  generic: "开户失败，请重试。"
};

export default async function NewClientPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const { error } = await searchParams;

  return (
    <main className="admin-shell">
      <header className="admin-bar">
        <div className="admin-auth-brand">
          <BrandLockup caption="运营控制台" height={38} />
        </div>
        <div className="admin-bar-right">
          <Link className="row-action" href="/admin">客户管理</Link>
          <span className="admin-operator">
            <strong>{operator.displayName}</strong>
            <small>{operator.email}</small>
          </span>
          <form action={operatorSignOut}>
            <button className="sign-out" type="submit">退出登录</button>
          </form>
        </div>
      </header>

      <div className="profile-page">
        <Link className="admin-back" href="/admin">
          <ArrowLeft size={14} aria-hidden="true" /> 客户列表
        </Link>

        <div className="profile-heading">
          <div>
            <h1>新建客户</h1>
            <p className="profile-sub">
              由运营代为开户。邮箱将直接标记为已验证，客户可立即使用初始密码登录。
            </p>
          </div>
        </div>

        {error && ERROR_MESSAGES[error] && (
          <p className="admin-alert" role="alert">{ERROR_MESSAGES[error]}</p>
        )}

        <form action={openClientAccount}>
          <section className="profile-card">
            <div className="profile-card-head">
              <h2>客户资料</h2>
              <span className="profile-card-note">客户号自动生成</span>
            </div>
            <div className="profile-card-body">
              <div className="profile-fields">
                <label className="profile-field">
                  <span className="profile-label">姓名</span>
                  <input name="displayName" type="text" maxLength={160} required placeholder="客户全名" />
                </label>
                <label className="profile-field">
                  <span className="profile-label">电子邮箱</span>
                  <input name="email" type="email" maxLength={320} required placeholder="name@example.com" />
                </label>
                <label className="profile-field">
                  <span className="profile-label">首选语言</span>
                  <select name="preferredLanguage" defaultValue="English">
                    <option value="English">英语</option>
                    <option value="中文（简体）">中文（简体）</option>
                    <option value="日本語">日语</option>
                    <option value="Español">西班牙语</option>
                  </select>
                </label>
                <label className="profile-field">
                  <span className="profile-label">初始密码</span>
                  <input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required />
                </label>
                <label className="profile-field">
                  <span className="profile-label">确认密码</span>
                  <input name="confirmPassword" type="password" autoComplete="new-password" minLength={10} maxLength={128} required />
                </label>
              </div>
            </div>
          </section>

          <section className="profile-card">
            <div className="profile-card-head">
              <h2>初始入资</h2>
              <span className="profile-card-note">可留空，稍后再记账</span>
            </div>
            <div className="profile-card-body">
              <div className="profile-fields">
                <label className="profile-field">
                  <span className="profile-label">金额（USD）</span>
                  <input name="amount" type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0.00" />
                </label>
                <label className="profile-field">
                  <span className="profile-label">附言（可选）</span>
                  <input name="reference" type="text" maxLength={200} placeholder="将展示在客户对账单中" />
                </label>
              </div>
            </div>
            <div className="profile-actions">
              <button className="primary-action" type="submit">创建客户账户</button>
            </div>
          </section>
        </form>

        <p className="settings-footnote">
          客户自助注册时需要通过邮箱验证；由运营代为开户的账户视为已完成身份核验，无需再验证邮箱。
        </p>
      </div>
    </main>
  );
}