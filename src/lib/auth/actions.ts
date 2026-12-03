"use server";

/**
 * Registration, sign-in and sign-out.
 *
 * Every failure is reported back to the form as a message; the browser never
 * receives a session cookie unless the credentials were verified server-side.
 */

import { redirect } from "next/navigation";
import { ensureClientAccount } from "@/lib/ledger/store";
import { recordAudit } from "@/lib/audit/store";
import { mailerConfigured } from "@/lib/email/mailer";
import { getI18n } from "@/lib/i18n";
import { verifyCopyFor } from "@/lib/i18n/verify-copy";
import { hashPassword, verifyPassword } from "./password";
import { createSession, destroySession } from "./session";
import { createMfaChallenge } from "./mfa-challenge";
import { hasActiveMfa } from "@/lib/mfa/store";
import { createUser, findUserByEmail, normalizeEmail, recordLogin } from "./store";
import { sendVerificationEmail } from "./verification";

export type AuthState = {
  error?: string;
  /** Registration finished but the address still has to be proven. */
  notice?: string;
  /** Development-only verification link when no mailer is configured. */
  devLink?: string;
  needsVerification?: boolean;
} | null;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD_LENGTH = 10;

/**
 * Compared against when no account exists, so a failed lookup costs the same
 * time as a wrong password and does not reveal which emails are registered.
 */
const DUMMY_HASH = `scrypt$${"0".repeat(32)}$${"0".repeat(128)}`;

export async function signIn(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Enter your email address and password." };
  }

  const user = await findUserByEmail(email);
  const verified = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !verified) {
    return { error: "Email or password is incorrect." };
  }

  // A password alone is not enough: the address has to be proven before the
  // portal opens. Accounts opened by an operator are created verified, so that
  // path is unaffected.
  if (!user.emailVerifiedAt) {
    return {
      error: "Verify your email address before signing in.",
      needsVerification: true
    };
  }

  // The password is the first factor; an enrolled authenticator is the second.
  if (await hasActiveMfa(user.id)) {
    await createMfaChallenge(user.id, formData.get("remember") === "on");
    redirect("/login/mfa");
  }

  await recordLogin(user.id);
  await createSession(user.id, formData.get("remember") === "on");
  // A failed audit write must not block a valid sign-in; the session and the
  // login timestamp are already committed by this point.
  await recordAudit({
    actorId: user.id,
    actorEmail: user.email,
    actorName: user.displayName,
    action: "auth.signin",
    targetType: "auth",
    targetId: user.id,
    targetLabel: user.email,
    detail: "client sign-in"
  }).catch(() => undefined);
  redirect("/client");
}

export async function signUp(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const displayName = String(formData.get("displayName") ?? "").trim();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (displayName.length < 2) {
    return { error: "Enter your full name." };
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { error: "Enter a valid email address." };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.` };
  }
  if (password !== confirmPassword) {
    return { error: "The two passwords do not match." };
  }

  const passwordHash = await hashPassword(password);

  let created;
  try {
    created = await createUser({ email, displayName, passwordHash });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_TAKEN") {
      return { error: "An account with this email address already exists." };
    }
    throw error;
  }

  // Every client gets their account on registration: there is no separate
  // "open an account" step and no way to hold more than one.
  await ensureClientAccount(created.id);

  // Registration does not sign the client in. The address has to be proven
  // first; `/verify-email` can resend the link, and an operator can open the
  // account on the client's behalf when email is not available.
  const { locale } = await getI18n();
  const copy = verifyCopyFor(locale);
  let devLink: string | undefined;

  try {
    const sent = await sendVerificationEmail(created, copy);
    if (!mailerConfigured() && process.env.NODE_ENV !== "production") devLink = sent.link;
  } catch (error) {
    // A mail outage must not lose the registration that is already committed;
    // the client can request a new link once delivery recovers.
    console.error(
      "[signup] verification mail failed:",
      error instanceof Error ? error.message : error
    );
  }

  await recordAudit({
    actorId: created.id,
    actorEmail: created.email,
    actorName: created.displayName,
    action: "auth.verify_request",
    targetType: "auth",
    targetId: created.id,
    targetLabel: created.email,
    detail: "registration pending email verification"
  }).catch(() => undefined);

  return { notice: copy.body, ...(devLink ? { devLink } : {}) };
}

export async function signOut(): Promise<void> {
  await destroySession();
  redirect("/");
}
