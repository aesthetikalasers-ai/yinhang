"use server";

/**
 * Registration, sign-in and sign-out.
 *
 * Every failure is reported back to the form as a message; the browser never
 * receives a session cookie unless the credentials were verified server-side.
 */

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ensureClientAccount } from "@/lib/ledger/store";
import { recordAudit } from "@/lib/audit/store";
import { rateLimit } from "@/lib/security/rate-limit";
import { hashPassword, verifyPassword } from "./password";
import { createSession, destroySession } from "./session";
import { createMfaChallenge } from "./mfa-challenge";
import { hasActiveMfa } from "@/lib/mfa/store";
import { clearSignInFailures, openSignIn, recordSignInFailure } from "./login-guard";
import { validatePassword } from "./password-policy";
import { hashAddress } from "./session-utils";
import { createUser, findUserByEmail, normalizeEmail, recordLogin, updateUserProfile } from "./store";
import { getI18n, interpolate, localeNames, type Translator } from "@/lib/i18n";
import { passwordCopyFor } from "@/lib/i18n/password-copy";

export type AuthState = { error?: string } | null;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** One registration window per address: five attempts an hour. */
const REGISTER_PER_ADDRESS = 5;
const REGISTER_WINDOW_MS = 60 * 60 * 1000;

async function requestIpHash(): Promise<string | null> {
  const incoming = await headers();
  const forwarded = incoming.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || incoming.get("x-real-ip") || null;
  return hashAddress(ip);
}

function lockoutMessage(retryAfterMs: number, t: Translator): string {
  const minutes = Math.max(1, Math.ceil(retryAfterMs / 60_000));
  const key = minutes === 1 ? "auth.error.locked.one" : "auth.error.locked.many";
  return interpolate(t(key), { minutes: String(minutes) });
}


/**
 * Compared against when no account exists, so a failed lookup costs the same
 * time as a wrong password and does not reveal which emails are registered.
 */
const DUMMY_HASH = `scrypt$${"0".repeat(32)}$${"0".repeat(128)}`;

export async function signIn(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const { locale, t } = await getI18n();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: t("auth.error.required") };
  }

  // Throttle before the password is hashed: a blocked attempt must not cost
  // the server a scrypt run, and five wrong passwords lock the account for the
  // rest of the window even if the right one follows.
  const ipHash = await requestIpHash();
  const gate = await openSignIn("client", ipHash, email);
  if (!gate.ok) return { error: lockoutMessage(gate.retryAfterMs, t) };

  const user = await findUserByEmail(email);
  const verified = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !verified) {
    await recordSignInFailure("client", ipHash, email);
    return { error: t("auth.error.credentials") };
  }

  // A verified sign-in clears the account counter so a mistyped password does
  // not count against the next window.
  await clearSignInFailures("client", email);

  // Keep the account language aligned with the language the client just signed
  // in with. Notices, event mail and statement PDFs all read this field, so a
  // stale "English" would make a Chinese session receive English mail.
  if (user.preferredLanguage !== localeNames[locale]) {
    await updateUserProfile(user.id, { preferredLanguage: localeNames[locale] }).catch(() => undefined);
  }

  // Opening an account completes verification: the operator checked identity in
  // person for 代为开户, and a self-registered address is recorded as confirmed
  // at creation. The flag is informational only and never blocks sign-in.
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
  const { locale, t } = await getI18n();
  const passwordCopy = passwordCopyFor(locale);
  const displayName = String(formData.get("displayName") ?? "").trim();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (displayName.length < 2) {
    return { error: t("auth.error.name") };
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { error: passwordCopy.errors.invalidEmail };
  }
  if (password !== confirmPassword) {
    return { error: passwordCopy.errors.mismatch };
  }

  // The same policy the reset and change forms apply: length bounds plus the
  // rule that neither the name nor the email may appear in the password.
  const rule = validatePassword(password, { email, displayName });
  if (rule) return { error: passwordCopy.errors[rule] };

  // Sign-up runs scrypt and writes a record, so it is throttled per address
  // before either happens.
  const ipHash = await requestIpHash();
  const perAddress = await rateLimit(
    `register:${ipHash ?? "unknown"}`,
    REGISTER_PER_ADDRESS,
    REGISTER_WINDOW_MS
  );
  if (!perAddress.ok) return { error: lockoutMessage(perAddress.retryAfterMs, t) };

  const passwordHash = await hashPassword(password);

  let created;
  try {
    created = await createUser({
      email,
      displayName,
      passwordHash,
      preferredLanguage: localeNames[locale]
    });
  } catch (error) {
    if (error instanceof Error && ["EMAIL_TAKEN", "IDENTITY_TAKEN"].includes(error.message)) {
      return { error: t("auth.error.exists") };
    }
    throw error;
  }

  // Every client gets their account on registration: there is no separate
  // "open an account" step and no way to hold more than one.
  await ensureClientAccount(created.id);

  // The account exists, so the address is already recorded as confirmed by
  // createUser. Sign the client in straight away; /verify-email stays available
  // for older records that were created before this rule.
  await recordAudit({
    actorId: created.id,
    actorEmail: created.email,
    actorName: created.displayName,
    action: "client.create",
    targetType: "client",
    targetId: created.id,
    targetLabel: `${created.displayName} <${created.email}>`,
    detail: `自助注册开户 · ${created.clientNumber}`
  }).catch(() => undefined);

  await recordLogin(created.id);
  await createSession(created.id);
  redirect("/client");
}

export async function signOut(): Promise<void> {
  await destroySession();
  redirect("/");
}
