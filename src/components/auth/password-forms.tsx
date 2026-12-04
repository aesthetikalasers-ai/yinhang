"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import {
  changePassword,
  requestPasswordReset,
  resetPassword,
  type PasswordState
} from "@/lib/auth/password-actions";
import type { PasswordCopy } from "@/lib/i18n/password-copy";

function Submit({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <button className="primary-action large signin-submit" type="submit" disabled={pending}>
      {pending ? pendingLabel : label}
      {!pending && <ArrowRight size={15} aria-hidden="true" />}
    </button>
  );
}

export function ForgotPasswordForm({ copy, supportEmail }: { copy: PasswordCopy; supportEmail?: string }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(requestPasswordReset, null);

  return (
    <form className="signin-form" action={action} noValidate>
      <label>
        <span>{copy.forgot.emailLabel}</span>
        <input type="email" name="email" autoComplete="username" spellCheck={false} required />
      </label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      {state?.success && <p className="form-success" role="status">{state.success}</p>}
      {state?.notice && (
        <div className="reset-handoff" role="status">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>{state.notice}</span>
        </div>
      )}
      {state?.devLink && (
        <p className="signin-help">
          {copy.forgot.devHint}{" "}
          <a href={state.devLink}>/reset-password</a>
        </p>
      )}
      <Submit pending={pending} label={copy.forgot.submit} pendingLabel={copy.forgot.pending} />

      {/* A reset link only helps if it can be delivered. The desk can issue one
          from the client record after verifying the caller, so the route is
          always visible — not only after a failed request. */}
      <div className="reset-contact">
        <p className="reset-contact-title">{copy.forgot.contactTitle}</p>
        <p className="reset-contact-body">{copy.forgot.contactBody}</p>
        {supportEmail && (
          <a className="reset-contact-action" href={`mailto:${supportEmail}`}>
            {copy.forgot.contactAction}
          </a>
        )}
      </div>

      <p className="signin-help">
        <Link href="/">{copy.common.back}</Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ copy, token }: { copy: PasswordCopy; token: string }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(resetPassword, null);

  if (state?.success) {
    return (
      <div className="signin-form">
        <p className="form-success" role="status">{state.success}</p>
        <p className="signin-help">
          <Link href="/">{copy.common.back}</Link>
        </p>
      </div>
    );
  }

  return (
    <form className="signin-form" action={action} noValidate>
      <input type="hidden" name="token" value={token} />
      <label>
        <span>{copy.reset.passwordLabel}</span>
        <input type="password" name="password" autoComplete="new-password" minLength={10} maxLength={128} required />
      </label>
      <label>
        <span>{copy.reset.confirmLabel}</span>
        <input type="password" name="confirmPassword" autoComplete="new-password" minLength={10} maxLength={128} required />
      </label>
      <p className="signin-help">{copy.common.rules}</p>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <Submit pending={pending} label={copy.reset.submit} pendingLabel={copy.reset.pending} />
    </form>
  );
}

export function ChangePasswordForm({ copy }: { copy: PasswordCopy }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePassword, null);

  return (
    <form className="signin-form" action={action} noValidate>
      <label>
        <span>{copy.change.currentLabel}</span>
        <input type="password" name="currentPassword" autoComplete="current-password" required />
      </label>
      <label>
        <span>{copy.change.passwordLabel}</span>
        <input type="password" name="password" autoComplete="new-password" minLength={10} maxLength={128} required />
      </label>
      <label>
        <span>{copy.change.confirmLabel}</span>
        <input type="password" name="confirmPassword" autoComplete="new-password" minLength={10} maxLength={128} required />
      </label>
      <p className="signin-help">{copy.common.rules}</p>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      {state?.success && <p className="form-success" role="status">{state.success}</p>}
      <button className="primary-action" type="submit" disabled={pending}>
        {pending ? copy.change.pending : copy.change.submit}
      </button>
    </form>
  );
}
