"use client";

import { useActionState } from "react";
import { operatorSignIn, type OperatorAuthState } from "@/lib/operator/actions";
import type { Messages } from "@/lib/i18n/messages/en";

export function OperatorLoginForm({ messages }: { messages: Messages }) {
  const [state, formAction, pending] = useActionState<OperatorAuthState, FormData>(operatorSignIn, null);

  return (
    <form className="signin-form" action={formAction} noValidate>
      <label>
        <span>{messages["auth.email"]}</span>
        <input
          type="email"
          name="email"
          placeholder={messages["auth.emailPlaceholder"]}
          autoComplete="username"
          spellCheck={false}
          required
        />
      </label>
      <label>
        <span>{messages["auth.password"]}</span>
        <input
          type="password"
          name="password"
          placeholder={messages["auth.passwordPlaceholder"]}
          autoComplete="current-password"
          required
        />
      </label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="primary-action large signin-submit" type="submit" disabled={pending}>
        {pending ? messages["auth.signingIn"] : messages["auth.signIn"]}
      </button>
    </form>
  );
}