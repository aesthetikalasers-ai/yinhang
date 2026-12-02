"use client";

import { useActionState } from "react";
import { operatorSignIn, type OperatorAuthState } from "@/lib/operator/actions";

export function OperatorLoginForm() {
  const [state, formAction, pending] = useActionState<OperatorAuthState, FormData>(operatorSignIn, null);

  return (
    <form className="signin-form" action={formAction} noValidate>
      <label>
        <span>Operator email</span>
        <input
          type="email"
          name="email"
          placeholder="name@example.com"
          autoComplete="username"
          spellCheck={false}
          required
        />
      </label>
      <label>
        <span>Password</span>
        <input type="password" name="password" autoComplete="current-password" required />
      </label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="primary-action large signin-submit" type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}