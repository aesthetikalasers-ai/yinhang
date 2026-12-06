"use server";

/**
 * Two-factor authentication actions.
 *
 * Enrolment shows the secret once; only its ciphertext is stored. Verification
 * is rate-limited, the accepted time step is recorded (no replay), and every
 * change is audited. The operator console can reset an enrolment but never read
 * the secret.
 */

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordAudit } from "@/lib/audit/store";
import { isDatabaseConfigured } from "@/lib/db";
import { encryptSecret } from "@/lib/security/secret-box";
import { getI18n } from "@/lib/i18n";
import { mfaCopyFor } from "@/lib/i18n/mfa-copy";
import { rateLimit } from "@/lib/security/rate-limit";
import {
  claimTotpStep,
  confirmMfa,
  consumeRecoveryCode,
  createPendingMfa,
  disableMfa,
  getActiveMfa,
  getPendingMfa,
  hasActiveMfa
} from "@/lib/mfa/store";
import { hashAddress } from "./session-utils";
import { generateTotpSecret, verifyTotp } from "./totp";
import { verifyPassword } from "./password";
import { clearMfaChallenge, readMfaChallenge } from "./mfa-challenge";
import { createSession } from "./session";
import { findUserById, recordLogin } from "./store";
import { getSessionUser } from "./user";

export type MfaState = { error?: string; codes?: string[]; success?: boolean } | null;

async function requestIpHash(): Promise<string | null> {
  const incoming = await headers();
  const forwarded = incoming.get("x-forwarded-for");
  return hashAddress(forwarded?.split(",")[0]?.trim() || incoming.get("x-real-ip"));
}

export async function beginTotpEnrollment(): Promise<void> {
  const user = await getSessionUser();
  if (!user) redirect("/");

  if (!isDatabaseConfigured()) redirect("/client/settings/mfa?error=unavailable");
  if (await hasActiveMfa(user.id)) redirect("/client/settings/mfa?error=enabled");

  const id = await createPendingMfa(user.id, encryptSecret(generateTotpSecret()), "Authenticator app");
  redirect(`/client/settings/mfa?setup=${id}`);
}

export async function confirmTotpEnrollment(
  _previous: MfaState,
  formData: FormData
): Promise<MfaState> {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const { locale } = await getI18n();
  const copy = mfaCopyFor(locale);

  const methodId = String(formData.get("methodId") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();

  const pending = await getPendingMfa(user.id, methodId);
  if (!pending) return { error: copy.errors.notFound };

  // First code proves the app was configured with the scanned secret.
  if (verifyTotp(pending.secret, code) === null) return { error: copy.errors.invalidCode };

  const codes = await confirmMfa(user.id, methodId);
  if (codes.length === 0) return { error: copy.errors.generic };

  await recordAudit({
    actorId: user.id,
    actorEmail: user.email,
    actorName: user.displayName,
    action: "auth.mfa_enabled",
    targetType: "auth",
    targetId: user.id,
    targetLabel: user.email,
    detail: "TOTP enrolment confirmed"
  }).catch(() => undefined);

  revalidatePath("/client/settings");
  revalidatePath("/client/settings/mfa");
  return { codes };
}

export async function disableTotp(_previous: MfaState, formData: FormData): Promise<MfaState> {
  const sessionUser = await getSessionUser();
  if (!sessionUser) redirect("/");

  const { locale } = await getI18n();
  const copy = mfaCopyFor(locale);

  const password = String(formData.get("password") ?? "");
  const code = String(formData.get("code") ?? "").trim();

  const user = await findUserById(sessionUser.id);
  if (!user) redirect("/");
  if (!(await verifyPassword(password, user.passwordHash))) {
    return { error: copy.errors.wrongPassword };
  }

  const active = await getActiveMfa(user.id);
  if (!active) redirect("/client/settings/mfa");

  const step = verifyTotp(active.secret, code);
  if (step !== null) {
    if (!(await claimTotpStep(active.id, step))) return { error: copy.errors.invalidCode };
  } else if (!(await consumeRecoveryCode(user.id, code))) {
    return { error: copy.errors.invalidCode };
  }

  await disableMfa(user.id, active.id);
  await recordAudit({
    actorId: user.id,
    actorEmail: user.email,
    actorName: user.displayName,
    action: "auth.mfa_disabled",
    targetType: "auth",
    targetId: user.id,
    targetLabel: user.email,
    detail: "TOTP disabled by the account holder"
  }).catch(() => undefined);

  revalidatePath("/client/settings");
  revalidatePath("/client/settings/mfa");
  return { success: true };
}

export async function completeMfaChallenge(
  _previous: MfaState,
  formData: FormData
): Promise<MfaState> {
  const { locale } = await getI18n();
  const copy = mfaCopyFor(locale);

  const challenge = await readMfaChallenge();
  if (!challenge) return { error: copy.errors.expired };

  const ipHash = await requestIpHash();
  const limited = await rateLimit(`mfa:${ipHash ?? "unknown"}:${challenge.uid}`, 8, 5 * 60 * 1000);
  if (!limited.ok) return { error: copy.errors.rateLimited };

  const code = String(formData.get("code") ?? "").trim();
  const active = await getActiveMfa(challenge.uid);
  if (!active) {
    await clearMfaChallenge();
    return { error: copy.errors.expired };
  }

  let accepted = false;
  let method: "totp" | "recovery" = "totp";

  const step = verifyTotp(active.secret, code);
  if (step !== null) {
    accepted = await claimTotpStep(active.id, step);
  }
  if (!accepted) {
    accepted = await consumeRecoveryCode(active.userId, code);
    method = "recovery";
  }
  if (!accepted) return { error: copy.errors.invalidCode };

  await clearMfaChallenge();
  await recordLogin(active.userId);
  await createSession(active.userId, challenge.remember);

  const user = await findUserById(active.userId);
  await recordAudit({
    actorId: active.userId,
    actorEmail: user?.email ?? "",
    actorName: user?.displayName ?? "",
    action: "auth.mfa_success",
    targetType: "auth",
    targetId: active.userId,
    targetLabel: method,
    detail: method === "recovery" ? "second factor via recovery code" : "second factor via TOTP"
  }).catch(() => undefined);

  redirect("/client");
}
