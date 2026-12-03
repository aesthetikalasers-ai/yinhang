import { appUrl, sendMail } from "@/lib/email/mailer";
import type { VerifyCopy } from "@/lib/i18n/verify-copy";
import { issueAuthToken } from "./auth-tokens";

export const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Issue and send a verification link. Returns the link so a development run can
 * show it when no mail provider is configured.
 */
export async function sendVerificationEmail(
  user: { id: string; email: string; displayName: string },
  copy: VerifyCopy,
  ipHash?: string | null
): Promise<{ link: string }> {
  const token = await issueAuthToken({
    userId: user.id,
    purpose: "EMAIL_VERIFICATION",
    ttlMs: VERIFICATION_TTL_MS,
    requestIpHash: ipHash ?? null
  });
  const link = `${appUrl()}/verify-email?token=${encodeURIComponent(token)}`;

  await sendMail({
    to: user.email,
    subject: `${copy.title} · Private Bank`,
    text: `${copy.body}\n\n${link}`
  });

  return { link };
}