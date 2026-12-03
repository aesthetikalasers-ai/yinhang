"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import {
  completeMfaChallenge,
  confirmTotpEnrollment,
  disableTotp,
  type MfaState
} from "@/lib/auth/mfa-actions";
import type { MfaCopy } from "@/lib/i18n/mfa-copy";

function Submit({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <button className="primary-action large signin-submit" type="submit" disabled={pending}>
      {pending ? pendingLabel : label}
      {!pending && <ArrowRight size={15} aria-hidden="true" />}
    </button>
  );
}

export function MfaChallengeForm({ copy }: { copy: MfaCopy }) {
  const [state, action, pending] = useActionState<MfaState, FormData>(completeMfaChallenge, null);

  return (
    <form className="signin-form" action={action} noValidate>
      <label>
        <span>{copy.codeLabel}</span>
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
      <p className="signin-help">{copy.useRecovery}</p>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <Submit pending={pending} label={copy.loginSubmit} pendingLabel={copy.loginPending} />
    </form>
  );
}

export function ConfirmTotpForm({ copy, methodId }: { copy: MfaCopy; methodId: string }) {
  const [state, action, pending] = useActionState<MfaState, FormData>(confirmTotpEnrollment, null);

  if (state?.codes && state.codes.length > 0) {
    return (
      <div className="signin-form">
        <h3 className="ledger-form-title">{copy.recoveryTitle}</h3>
        <p className="signin-help">{copy.recoveryNote}</p>
        <ul className="recovery-codes">
          {state.codes.map((code) => (
            <li key={code}><code>{code}</code></li>
          ))}
        </ul>
        <p className="signin-help">
          <Link href="/client/settings">{copy.back}</Link>
        </p>
      </div>
    );
  }

  return (
    <form className="signin-form" action={action} noValidate>
      <input type="hidden" name="methodId" value={methodId} />
      <label>
        <span>{copy.codeLabel}</span>
        <input
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
        />
      </label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <Submit pending={pending} label={copy.confirm} pendingLabel={copy.confirming} />
    </form>
  );
}

export function DisableTotpForm({ copy }: { copy: MfaCopy }) {
  const [state, action, pending] = useActionState<MfaState, FormData>(disableTotp, null);

  if (state?.success) {
    return (
      <div className="signin-form">
        <p className="form-success" role="status">{copy.disabled}</p>
        <p className="signin-help">
          <Link href="/client/settings">{copy.back}</Link>
        </p>
      </div>
    );
  }

  return (
    <form className="signin-form" action={action} noValidate>
      <label>
        <span>{copy.passwordLabel}</span>
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      <label>
        <span>{copy.codeLabel}</span>
        <input
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={20}
          required
        />
      </label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="primary-action danger" type="submit" disabled={pending}>
        {pending ? copy.disabling : copy.disable}
      </button>
    </form>
  );
}
