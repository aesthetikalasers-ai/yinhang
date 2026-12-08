"use client";

import { useActionState } from "react";
import {
  issueClientPasswordReset,
  setClientPassword,
  type ClientPasswordResetState
} from "@/lib/operator/actions";

/**
 * Password handling for the client record.
 *
 * The desk cannot read a password, but it can replace one. Setting it directly
 * is the primary path: it needs no mail service, so a verified phone call is
 * enough to restore access. Issuing a single-use link stays available underneath
 * for the cases where handing the client a link is preferable.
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
  const [setState, setAction, setPending] = useActionState<ClientPasswordResetState, FormData>(
    setClientPassword,
    null
  );
  const [linkState, linkAction, linkPending] = useActionState<ClientPasswordResetState, FormData>(
    issueClientPasswordReset,
    null
  );

  return (
    <div className="profile-card-body">
      <p className="caption" style={{ marginTop: 0 }}>
        密码以哈希保存，后台无法查看。可以直接为
        <strong> {email} </strong>
        设置新密码，该客户当前的所有登录会话会立即失效；也可以改为生成一次性链接，由客户自行设置。
      </p>

      <form action={setAction}>
        <input type="hidden" name="userId" value={userId} />
        <div className="profile-fields">
          <label className="profile-field">
            <span className="profile-label">新密码（至少 10 个字符）</span>
            <input
              name="password"
              type="password"
              required
              minLength={10}
              maxLength={128}
              autoComplete="new-password"
            />
          </label>
          <label className="profile-field">
            <span className="profile-label">再次输入新密码</span>
            <input
              name="confirm"
              type="password"
              required
              minLength={10}
              maxLength={128}
              autoComplete="new-password"
            />
          </label>
          <label className="profile-field">
            <span className="profile-label">操作原因</span>
            <input
              name="reason"
              type="text"
              required
              minLength={3}
              maxLength={200}
              placeholder="例如：客户来电并已通过身份核验"
            />
          </label>
        </div>
        <div className="profile-actions">
          <button className="primary-action" type="submit" disabled={setPending}>
            {setPending ? "设置中…" : "直接设置新密码"}
          </button>
        </div>
      </form>

      {setState?.error && (
        <p className="form-error" role="alert" style={{ marginTop: 10 }}>{setState.error}</p>
      )}
      {setState?.success && (
        <p className="form-success" role="status" style={{ marginTop: 10 }}>{setState.success}</p>
      )}

      <details className="admin-alt-action">
        <summary>改为生成一次性链接，由客户自行设置</summary>
        <form action={linkAction}>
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
            <button className="primary-action" type="submit" disabled={linkPending}>
              {linkPending ? "生成中…" : mailConfigured ? "发送重置链接" : "生成重置链接"}
            </button>
          </div>
        </form>

        {linkState?.error && (
          <p className="form-error" role="alert" style={{ marginTop: 10 }}>{linkState.error}</p>
        )}
        {linkState?.success && (
          <p className="form-success" role="status" style={{ marginTop: 10 }}>{linkState.success}</p>
        )}
        {linkState?.link && (
          <div className="reset-link-box">
            <span className="profile-label">一次性链接</span>
            <code>{linkState.link}</code>
            <p className="caption">
              关闭或刷新本页后不再显示。链接只可使用一次，客户设置新密码后立即失效。
            </p>
          </div>
        )}
      </details>
    </div>
  );
}