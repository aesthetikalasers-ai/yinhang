"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import { signIn, signUp, type AuthState } from "@/lib/auth/actions";

export function SignInForm() {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(signIn, null);

  return (
    <form className="signin-form" action={formAction} noValidate>
      <label>
        <span>Email address</span>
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
        <input
          type="password"
          name="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          required
        />
      </label>
      <label className="signin-row">
        <input type="checkbox" name="remember" />
        <span>Remember this device</span>
      </label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="primary-action large signin-submit" type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
        {!pending && <ArrowRight size={15} aria-hidden="true" />}
      </button>
      <div className="signin-links">
        <span>Forgot password</span>
        <Link href="/register">Open an account</Link>
      </div>
    </form>
  );
}

export function RegisterForm() {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(signUp, null);

  return (
    <form className="signin-form" action={formAction} noValidate>
      <label>
        <span>Full name</span>
        <input
          type="text"
          name="displayName"
          placeholder="As it should appear on your statements"
          autoComplete="name"
          required
        />
      </label>
      <label>
        <span>Email address</span>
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
        <input
          type="password"
          name="password"
          placeholder="At least 10 characters"
          autoComplete="new-password"
          minLength={10}
          required
        />
      </label>
      <label>
        <span>Confirm password</span>
        <input
          type="password"
          name="confirmPassword"
          placeholder="Re-enter your password"
          autoComplete="new-password"
          minLength={10}
          required
        />
      </label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="primary-action large signin-submit" type="submit" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
        {!pending && <ArrowRight size={15} aria-hidden="true" />}
      </button>
      <div className="signin-links">
        <span>Your client number is issued on registration</span>
      </div>
    </form>
  );
}