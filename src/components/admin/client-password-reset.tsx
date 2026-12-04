"use client";

import { useActionState } from "react";
import { issueClientPasswordReset, type ClientPasswordResetState } from "@/lib/operator/actions";

/**
 * Password reset for the client record.
 *
 * The desk cannot read or type a password: it issues the single-use link and
 * reports where it went. Without a mailer the link is shown once here, for the
 * operator to pass on through a channel they have already verified.
 */
export function ClientPasswordReset({
  userId,
  email,
  mailConfigured
}: {
  userId: string;
  email: string;
  mailConfigured: boolean;
}) {
  const [state, action, pending] = useActionState<ClientPasswordResetState, FormData>(
    issueClientPasswordReset,
    null
  );

  return (
    <div className="profile-card-body">
      <p className="section-caption" style={{ marginTop: 0 }}>
        密码以哈希保存，后台无法查看或直接修改。此操作会为
        <strong> {email} </strong>
        生成一次性重置链接（45 分钟内有效），客户打开后自行设置新密码；重置成功后该客户其他登录会话会自动失效。
      </p>
      <form action={action}>
        <input type="hidden" name="userId" value={userId} />
        <div className="profile-fields">
          <label className="profile-field">
            <span className="profile-label">操作原因</span>
            <input
              name="reason"
              type="text"
              maxLength={200}
              required
              minLength={3}
              placeholder="例如：客户来电并已通过身份核验"
            />
          </label>
        </div>
        <div className="profile-actions">
          <button className="primary-action" type="submit" disabled={pending}>
            {pending ? "生成中…" : mailConfigured ? "发送重置链接" : "生成重置链接"}
          </button>
        </div>
      </form>

      {state?.error && (
        <p className="form-error" role="alert" style={{ marginTop: 10 }}>{state.error}</p>
      )}
      {state?.success && (
        <p className="form-success" role="status" style={{ marginTop: 10 }}>{state.success}</p>
      )}
      {state?.link && (
        <div className="reset-link-box">
          <span className="profile-label">一次性链接</span>
          <code>{state.link}</code>
          <p className="section-caption">
            关闭或刷新本页后不再显示。链接只可使用一次，客户设置新密码后立即失效。
          </p>
        </div>
      )}
    </div>
  );
}