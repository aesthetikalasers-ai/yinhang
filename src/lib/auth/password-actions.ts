"use server";

/**
 * Password lifecycle: request a reset link, consume it, and change a password
 * from inside the session.
 *
 * Reset links are single-use, expire after 45 minutes and are stored as hashes.
 * Every successful change revokes other sessions, so a stolen cookie stops
 * working the moment the password is rotated.
 */

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { recordAudit } from "@/lib/audit/store";
import { appUrl, mailerConfigured, sendMail } from "@/lib/email/mailer";
import { getI18n } from "@/lib/i18n";
import { passwordCopyFor } from "@/lib/i18n/password-copy";
import { rateLimit } from "@/lib/security/rate-limit";
import { consumeAuthToken, issueAuthToken, peekAuthToken } from "./auth-tokens";
import { hashAddress } from "./session-utils";
import { verifyPassword, hashPassword } from "./password";
import { validatePassword } from "./password-policy";
import { readSession } from "./session";
import { revokeSubjectSessions } from "./session-store";
import { findUserByEmail, findUserById, normalizeEmail, setEmailVerified, setUserPassword } from "./store";
import { getSessionUser } from "./user";

export type PasswordState =
  | {
      error?: string;
      success?: string;
      /** Dev only: the link, when no mailer is configured. */
      devLink?: string;
      /** Mail could not be sent; the request goes to the desk instead. */
      notice?: string;
      handoff?: boolean;
    }
  | null;

const RESET_TTL_MS = 45 * 60 * 1000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function requestAddress(): Promise<{ ip: string | null; ipHash: string | null }> {
  const incoming = await headers();
  const forwarded = incoming.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || incoming.get("x-real-ip") || null;
  return { ip, ipHash: hashAddress(ip) };
}

export async function requestPasswordReset(
  _previous: PasswordState,
  formData: FormData
): Promise<PasswordState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const { locale } = await getI18n();
  const copy = passwordCopyFor(locale);

  if (!EMAIL_PATTERN.test(email)) return { error: copy.errors.invalidEmail };

  const { ipHash } = await requestAddress();
  const perAddress = await rateLimit(`reset-ip:${ipHash ?? "unknown"}`, 10, 15 * 60 * 1000);
  const perTarget = await rateLimit(`reset:${ipHash ?? "unknown"}:${email}`, 3, 15 * 60 * 1000);
  // Throttled requests get the same answer as a normal one: the response must
  // not reveal whether an address exists or how often it was requested.
  if (!perAddress.ok || !perTarget.ok) return { success: copy.forgot.sent };

  const mailReady = mailerConfigured();
  const user = await findUserByEmail(email);

  // Without a mailer a link cannot reach the client. Say so and route the
  // request to the desk, which can issue one from the client record once the
  // caller's identity has been verified — rather than reporting a delivery that
  // never happened.
  if (!mailReady && process.env.NODE_ENV !== "production") {
    // Local development: no mailer exists, so surface the link rather than
    // sending the developer to the desk. Production never takes this branch.
    if (!user) return { success: copy.forgot.sent };
    const token = await issueAuthToken({
      userId: user.id,
      purpose: "PASSWORD_RESET",
      ttlMs: RESET_TTL_MS,
      requestIpHash: ipHash
    });
    return {
      success: copy.forgot.sent,
      devLink: `${appUrl()}/reset-password?token=${encodeURIComponent(token)}`
    };
  }

  if (!mailReady) {
    if (user) {
      await recordAudit({
        actorId: user.id,
        actorEmail: user.email,
        actorName: user.displayName,
        action: "auth.password_reset_handoff",
        targetType: "auth",
        targetId: user.id,
        targetLabel: user.email,
        detail: "mail not configured; support agent must verify and issue a link"
      }).catch(() => undefined);
    }
    return { notice: copy.forgot.handoff, handoff: true };
  }

  if (user) {
    const token = await issueAuthToken({
      userId: user.id,
      purpose: "PASSWORD_RESET",
      ttlMs: RESET_TTL_MS,
      requestIpHash: ipHash
    });

    try {
      const link = `${appUrl()}/reset-password?token=${encodeURIComponent(token)}`;
      const subject = `${copy.forgot.title} · Private Bank`;

      await sendMail({
        to: user.email,
        subject,
        text: `${copy.forgot.intro}\n\n${link}\n\n${copy.common.rules}`
      });

    } catch (error) {
      // A configured mailer that fails is still no delivery: hand off instead
      // of claiming the message is on its way.
      console.error(
        "[password-reset] mail delivery failed:",
        error instanceof Error ? error.message : error
      );
      await recordAudit({
        actorId: user.id,
        actorEmail: user.email,
        actorName: user.displayName,
        action: "auth.password_reset_handoff",
        targetType: "auth",
        targetId: user.id,
        targetLabel: user.email,
        detail: "mail delivery failed; support agent must issue a link"
      }).catch(() => undefined);
      return { notice: copy.forgot.handoff, handoff: true };
    }

    await recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorName: user.displayName,
      action: "auth.password_reset_request",
      targetType: "auth",
      targetId: user.id,
      targetLabel: user.email,
      detail: "reset link issued"
    }).catch(() => undefined);
  } else if (process.env.NODE_ENV === "production") {
    // Unknown address: keep the response shape identical. The small delay
    // narrows the timing difference against the mail call for a real account.
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  return { success: copy.forgot.sent };
}

export async function resetPassword(
  _previous: PasswordState,
  formData: FormData
): Promise<PasswordState> {
  const { locale } = await getI18n();
  const copy = passwordCopyFor(locale);

  const token = String(formData.get("token") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  if (!token) return { error: copy.reset.missingToken };
  if (password !== confirm) return { error: copy.errors.mismatch };

  const peeked = await peekAuthToken(token, "PASSWORD_RESET");
  if (!peeked) return { error: copy.errors.invalidToken };

  const user = await findUserById(peeked.userId);
  if (!user) return { error: copy.errors.invalidToken };

  const rule = validatePassword(password, { email: user.email, displayName: user.displayName });
  if (rule) return { error: copy.errors[rule] };

  const passwordHash = await hashPassword(password);

  // Claim the token only after the password is valid, so a typo does not burn
  // the link. The conditional update still makes it single-use.
  const claimed = await consumeAuthToken(token, "PASSWORD_RESET");
  if (!claimed) return { error: copy.errors.invalidToken };

  const saved = await setUserPassword(user.id, passwordHash);
  if (!saved) return { error: copy.errors.generic };

  // Consuming a reset link proves control of the address, so it also clears an
  // outstanding email verification.
  await setEmailVerified(user.id, new Date().toISOString()).catch(() => undefined);

  await revokeSubjectSessions(user.id, "client");

  await recordAudit({
    actorId: user.id,
    actorEmail: user.email,
    actorName: user.displayName,
    action: "auth.password_reset",
    targetType: "auth",
    targetId: user.id,
    targetLabel: user.email,
    detail: "password reset via emailed link; all sessions revoked"
  }).catch(() => undefined);

  return { success: copy.reset.success };
}

export async function changePassword(
  _previous: PasswordState,
  formData: FormData
): Promise<PasswordState> {
  const sessionUser = await getSessionUser();
  if (!sessionUser) redirect("/");

  const { locale } = await getI18n();
  const copy = passwordCopyFor(locale);

  const current = String(formData.get("currentPassword") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  if (!current) return { error: copy.errors.wrongCurrent };
  if (password !== confirm) return { error: copy.errors.mismatch };

  const user = await findUserById(sessionUser.id);
  if (!user) redirect("/");

  if (!(await verifyPassword(current, user.passwordHash))) {
    return { error: copy.errors.wrongCurrent };
  }

  const rule = validatePassword(password, {
    email: user.email,
    displayName: user.displayName,
    currentPassword: current
  });
  if (rule) return { error: copy.errors[rule] };

  const saved = await setUserPassword(user.id, await hashPassword(password));
  if (!saved) return { error: copy.errors.generic };

  // Keep this device signed in; every other session is revoked.
  const currentSession = await readSession();
  await revokeSubjectSessions(user.id, "client", { exceptJti: currentSession?.jti ?? null });

  await recordAudit({
    actorId: user.id,
    actorEmail: user.email,
    actorName: user.displayName,
    action: "auth.password_change",
    targetType: "auth",
    targetId: user.id,
    targetLabel: user.email,
    detail: "password changed; other sessions revoked"
  }).catch(() => undefined);

  return { success: copy.change.success };
}
