"use client";

import { useActionState } from "react";
import { MailWarning } from "lucide-react";
import { resendVerification, type VerifyState } from "@/lib/auth/verify-actions";

/**
 * Banner shown in the portal while the client's address is unproven.
 *
 * An account opened by the desk starts unverified on purpose — a mistyped
 * mailbox would silently swallow password resets and statements. The client can
 * finish the job from here instead of being locked out of the information.
 */
export function VerifyEmailBanner({
  email,
  title,
  body,
  actionLabel,
  pendingLabel,
  sentLabel
}: {
  email: string;
  title: string;
  body: string;
  actionLabel: string;
  pendingLabel: string;
  sentLabel: string;
}) {
  const [state, action, pending] = useActionState<VerifyState, FormData>(resendVerification, null);

  return (
    <div className="verify-banner" role="status">
      <MailWarning size={16} aria-hidden="true" />
      <div className="verify-banner-body">
        <strong>{title}</strong>
        <p>{body}</p>
        {state?.success === "sent" ? (
          <p className="verify-banner-ok">{sentLabel}</p>
        ) : (
          <form action={action}>
            <input type="hidden" name="email" value={email} />
            <button className="row-action" type="submit" disabled={pending}>
              {pending ? pendingLabel : actionLabel}
            </button>
          </form>
        )}
        {state?.error && <p className="verify-banner-error">{state.error}</p>}
        {state?.devLink && (
          <a className="verify-banner-link" href={state.devLink}>/verify-email</a>
        )}
      </div>
    </div>
  );
}