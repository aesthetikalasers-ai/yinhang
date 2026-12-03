"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import { signIn, signUp, type AuthState } from "@/lib/auth/actions";
import type { Messages, MessageKey } from "@/lib/i18n/messages/en";

/** A client component cannot receive the server translator, only the data. */
type TranslateProps = { messages: Messages };
const makeT = (messages: Messages) => (key: MessageKey) => messages[key];

export function SignInForm({ messages }: TranslateProps) {
  const t = makeT(messages);
  const [state, formAction, pending] = useActionState<AuthState, FormData>(signIn, null);

  return (
    <form className="signin-form" action={formAction} noValidate>
      <label>
        <span>{t("auth.email")}</span>
        <input
          type="email"
          name="email"
          placeholder={t("auth.emailPlaceholder")}
          autoComplete="username"
          spellCheck={false}
          required
        />
      </label>
      <label>
        <span>{t("auth.password")}</span>
        <input
          type="password"
          name="password"
          placeholder={t("auth.passwordPlaceholder")}
          autoComplete="current-password"
          required
        />
      </label>
      <label className="signin-row">
        <input type="checkbox" name="remember" />
        <span>{t("auth.remember")}</span>
      </label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      {state?.needsVerification && (
        <p className="signin-help">
          <Link href="/verify-email">{t("auth.verify.resend")}</Link>
        </p>
      )}
      <button className="primary-action large signin-submit" type="submit" disabled={pending}>
        {pending ? t("auth.signingIn") : t("auth.signIn")}
        {!pending && <ArrowRight size={15} aria-hidden="true" />}
      </button>
      <div className="signin-links">
        <Link href="/forgot-password">{t("auth.forgot")}</Link>
        <Link href="/register">{t("auth.openAccount")}</Link>
      </div>
    </form>
  );
}

export function RegisterForm({ messages }: TranslateProps) {
  const t = makeT(messages);
  const [state, formAction, pending] = useActionState<AuthState, FormData>(signUp, null);

  return (
    <form className="signin-form" action={formAction} noValidate>
      <label>
        <span>{t("auth.fullName")}</span>
        <input
          type="text"
          name="displayName"
          placeholder={t("auth.fullNamePlaceholder")}
          autoComplete="name"
          required
        />
      </label>
      <label>
        <span>{t("auth.email")}</span>
        <input
          type="email"
          name="email"
          placeholder={t("auth.emailPlaceholder")}
          autoComplete="username"
          spellCheck={false}
          required
        />
      </label>
      <label>
        <span>{t("auth.password")}</span>
        <input
          type="password"
          name="password"
          placeholder={t("auth.passwordHint")}
          autoComplete="new-password"
          minLength={10}
          required
        />
      </label>
      <label>
        <span>{t("auth.confirmPassword")}</span>
        <input
          type="password"
          name="confirmPassword"
          placeholder={t("auth.confirmPlaceholder")}
          autoComplete="new-password"
          minLength={10}
          required
        />
      </label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      {state?.notice && <p className="form-success" role="status">{state.notice}</p>}
      {state?.devLink && (
        <p className="signin-help">
          {t("auth.verify.devHint")} <a href={state.devLink}>/verify-email</a>
        </p>
      )}
      <button className="primary-action large signin-submit" type="submit" disabled={pending}>
        {pending ? t("auth.creating") : t("auth.createAccount")}
        {!pending && <ArrowRight size={15} aria-hidden="true" />}
      </button>
      <div className="signin-links">
        <span>{t("auth.clientNumberNote")}</span>
      </div>
    </form>
  );
}