"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  completeOperatorMfaChallenge,
  confirmOperatorTotpEnrollment,
  disableOperatorTotp,
  type OperatorMfaState
} from "@/lib/operator/mfa-actions";

export function OperatorMfaChallengeForm() {
  const [state, action, pending] = useActionState<OperatorMfaState, FormData>(
    completeOperatorMfaChallenge,
    null
  );

  return (
    <form className="signin-form" action={action} noValidate>
      <label>
        <span>六位验证码</span>
        <input
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={20}
          required
          autoFocus
        />
      </label>
      <p className="signin-help">也可以输入一个恢复码。</p>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="primary-action large signin-submit" type="submit" disabled={pending}>
        {pending ? "验证中…" : "验证"}
      </button>
      <p className="signin-help">
        <Link href="/admin/login">返回登录</Link>
      </p>
    </form>
  );
}

export function OperatorTotpSetupForm({ methodId }: { methodId: string }) {
  const [state, action, pending] = useActionState<OperatorMfaState, FormData>(
    confirmOperatorTotpEnrollment,
    null
  );

  if (state?.codes && state.codes.length > 0) {
    return (
      <div className="signin-form">
        <h3 className="ledger-form-title">恢复码</h3>
        <p className="signin-help">
          请立即保存。每个恢复码只能使用一次，是丢失设备后唯一的登录方式。
        </p>
        <ul className="recovery-codes">
          {state.codes.map((code) => (
            <li key={code}><code>{code}</code></li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <form className="signin-form" action={action} noValidate>
      <input type="hidden" name="methodId" value={methodId} />
      <label>
        <span>六位验证码</span>
        <input name="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
      </label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="primary-action" type="submit" disabled={pending}>
        {pending ? "启用中…" : "启用"}
      </button>
    </form>
  );
}

export function OperatorTotpDisableForm() {
  const [state, action, pending] = useActionState<OperatorMfaState, FormData>(
    disableOperatorTotp,
    null
  );

  if (state?.success) {
    return <p className="form-success" role="status">两步验证已关闭。</p>;
  }

  return (
    <form className="signin-form" action={action} noValidate>
      <label>
        <span>密码</span>
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      <label>
        <span>六位验证码</span>
        <input name="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={20} required />
      </label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="primary-action danger" type="submit" disabled={pending}>
        {pending ? "关闭中…" : "关闭两步验证"}
      </button>
    </form>
  );
}