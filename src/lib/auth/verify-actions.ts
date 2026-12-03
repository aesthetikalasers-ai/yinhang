"use server";

/**
 * Email verification.
 *
 * Registration issues a 24-hour single-use link. Sign-in is refused until the
 * link is consumed, and changing the address from the console clears the
 * verification flag so the new address must be proven too.
 */

import { headers } from "next/headers";
import { recordAudit } from "@/lib/audit/store";
import { mailerConfigured } from "@/lib/email/mailer";
import { getI18n } from "@/lib/i18n";
import { verifyCopyFor } from "@/lib/i18n/verify-copy";
import { rateLimit } from "@/lib/security/rate-limit";
import { consumeAuthToken } from "./auth-tokens";
import { hashAddress } from "./session-utils";
import { findUserByEmail, findUserById, normalizeEmail, setEmailVerified } from "./store";
import { sendVerificationEmail } from "./verification";

export type VerifyState = {
  error?: string;
  success?: "verified" | "sent";
  devLink?: string;
} | null;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function verifyEmail(
  _previous: VerifyState,
  formData: FormData
): Promise<VerifyState> {
  const { locale } = await getI18n();
  const copy = verifyCopyFor(locale);

  const token = String(formData.get("token") ?? "").trim();
  if (!token) return { error: copy.invalid };

  const claimed = await consumeAuthToken(token, "EMAIL_VERIFICATION");
  if (!claimed) return { error: copy.invalid };

  const saved = await setEmailVerified(claimed.userId, new Date().toISOString());
  if (!saved) return { error: copy.invalid };

  const user = await findUserById(claimed.userId);
  if (user) {
    await recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorName: user.displayName,
      action: "auth.email_verified",
      targetType: "auth",
      targetId: user.id,
      targetLabel: user.email,
      detail: "email verification link consumed"
    }).catch(() => undefined);
  }

  return { success: "verified" };
}

export async function resendVerification(
  _previous: VerifyState,
  formData: FormData
): Promise<VerifyState> {
  const { locale } = await getI18n();
  const copy = verifyCopyFor(locale);

  const email = normalizeEmail(String(formData.get("email") ?? ""));
  if (!EMAIL_PATTERN.test(email)) return { error: copy.invalidEmail };

  const incoming = await headers();
  const forwarded = incoming.get("x-forwarded-for");
  const ipHash = hashAddress(forwarded?.split(",")[0]?.trim() || incoming.get("x-real-ip"));

  const perAddress = rateLimit(`verify-ip:${ipHash ?? "unknown"}`, 10, 15 * 60 * 1000);
  const perTarget = rateLimit(`verify:${ipHash ?? "unknown"}:${email}`, 3, 15 * 60 * 1000);
  if (!perAddress.ok || !perTarget.ok) return { success: "sent" };

  const user = await findUserByEmail(email);
  let devLink: string | undefined;

  if (user && !user.emailVerifiedAt) {
    try {
      const sent = await sendVerificationEmail(user, copy, ipHash);
      if (!mailerConfigured() && process.env.NODE_ENV !== "production") devLink = sent.link;
    } catch (error) {
      console.error(
        "[verify-email] mail delivery failed:",
        error instanceof Error ? error.message : error
      );
    }
  }

  return { success: "sent", ...(devLink ? { devLink } : {}) };
}