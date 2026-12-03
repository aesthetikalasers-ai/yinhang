"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import { resendVerification, verifyEmail, type VerifyState } from "@/lib/auth/verify-actions";
import type { VerifyCopy } from "@/lib/i18n/verify-copy";

export function VerifyEmailForm({ copy, token }: { copy: VerifyCopy; token: string }) {
  const [state, action, pending] = useActionState<VerifyState, FormData>(verifyEmail, null);

  if (state?.success === "verified") {
    return (
      <div className="signin-form">
        <p className="form-success" role="status">{copy.verified}</p>
        <p className="signin-help">
          <Link href="/">{copy.back}</Link>
        </p>
      </div>
    );
  }

  return (
    <form className="signin-form" action={action}>
      <input type="hidden" name="token" value={token} />
      <p className="signin-help">{copy.body}</p>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="primary-action large signin-submit" type="submit" disabled={pending}>
        {pending ? copy.pending : copy.submit}
        {!pending && <ArrowRight size={15} aria-hidden="true" />}
      </button>
    </form>
  );
}

export function ResendVerificationForm({ copy }: { copy: VerifyCopy }) {
  const [state, action, pending] = useActionState<VerifyState, FormData>(resendVerification, null);

  return (
    <form className="signin-form" action={action} noValidate>
      <h3 className="ledger-form-title">{copy.resendTitle}</h3>
      <label>
        <span>{copy.emailLabel}</span>
        <input type="email" name="email" autoComplete="username" spellCheck={false} required />
      </label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      {state?.success === "sent" && <p className="form-success" role="status">{copy.sent}</p>}
      {state?.devLink && (
        <p className="signin-help">
          {copy.devHint} <a href={state.devLink}>/verify-email</a>
        </p>
      )}
      <button className="primary-action" type="submit" disabled={pending}>
        {pending ? copy.pending : copy.resendSubmit}
      </button>
      <p className="signin-help">
        <Link href="/">{copy.back}</Link>
      </p>
    </form>
  );
}
