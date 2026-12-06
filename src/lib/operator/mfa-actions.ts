"use server";

/**
 * Operator two-factor authentication.
 *
 * The operator console is the highest-privilege surface, so the same TOTP rules
 * apply as on the client side: encrypted seeds, single-use recovery codes, a
 * replay guard, rate limiting and audit. A deployment operator derived from
 * environment variables can enrol too (its id is not a UUID).
 */

import { timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordAudit } from "@/lib/audit/store";
import { isDatabaseConfigured } from "@/lib/db";
import { encryptSecret } from "@/lib/security/secret-box";
import { rateLimit } from "@/lib/security/rate-limit";
import { hashAddress } from "@/lib/auth/session-utils";
import { generateTotpSecret, verifyTotp } from "@/lib/auth/totp";
import { verifyPassword } from "@/lib/auth/password";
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
import { getOperator } from "./current";
import {
  clearOperatorMfaChallenge,
  readOperatorMfaChallenge
} from "./mfa-challenge";
import { createOperatorSession } from "./session";
import { environmentOperator, findOperatorById } from "./store";

export type OperatorMfaState = { error?: string; codes?: string[]; success?: boolean } | null;

const COPY = {
  invalidCode: "验证码不正确，请使用最新的验证码。",
  expired: "验证已过期，请重新登录。",
  wrongPassword: "密码不正确。",
  alreadyEnabled: "两步验证已启用。",
  notFound: "该设置已失效。",
  unavailable: "两步验证需要数据库后端。",
  rateLimited: "尝试次数过多，请稍后再试。",
  generic: "操作失败，请重试。"
};

function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function requestIpHash(): Promise<string | null> {
  const incoming = await headers();
  const forwarded = incoming.get("x-forwarded-for");
  return hashAddress(forwarded?.split(",")[0]?.trim() || incoming.get("x-real-ip"));
}

/** Verify the console password for either a stored seat or the env operator. */
async function verifyOperatorPassword(operatorId: string, password: string): Promise<boolean> {
  const fromEnvironment = environmentOperator();
  if (fromEnvironment && fromEnvironment.id === operatorId) {
    return sameSecret(password, process.env.ADMIN_PASSWORD ?? "");
  }
  const stored = await findOperatorById(operatorId);
  return stored ? verifyPassword(password, stored.passwordHash) : false;
}

export async function beginOperatorTotpEnrollment(): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");
  if (!isDatabaseConfigured()) redirect("/admin/security?error=unavailable");
  if (await hasActiveMfa(operator.id, "operator")) redirect("/admin/security?error=enabled");

  const id = await createPendingMfa(
    operator.id,
    encryptSecret(generateTotpSecret()),
    "Operator authenticator",
    "operator"
  );
  redirect(`/admin/security?setup=${id}`);
}

export async function confirmOperatorTotpEnrollment(
  _previous: OperatorMfaState,
  formData: FormData
): Promise<OperatorMfaState> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const methodId = String(formData.get("methodId") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();

  const pending = await getPendingMfa(operator.id, methodId, "operator");
  if (!pending) return { error: COPY.notFound };
  if (verifyTotp(pending.secret, code) === null) return { error: COPY.invalidCode };

  const codes = await confirmMfa(operator.id, methodId, "operator");
  if (codes.length === 0) return { error: COPY.generic };

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "operator.mfa_enabled",
    targetType: "auth",
    targetId: operator.id,
    targetLabel: operator.email,
    detail: "operator TOTP enrolment confirmed"
  }).catch(() => undefined);

  revalidatePath("/admin/security");
  return { codes };
}

export async function disableOperatorTotp(
  _previous: OperatorMfaState,
  formData: FormData
): Promise<OperatorMfaState> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const password = String(formData.get("password") ?? "");
  const code = String(formData.get("code") ?? "").trim();

  if (!(await verifyOperatorPassword(operator.id, password))) {
    return { error: COPY.wrongPassword };
  }

  const active = await getActiveMfa(operator.id, "operator");
  if (!active) redirect("/admin/security");

  const step = verifyTotp(active.secret, code);
  if (step !== null) {
    if (!(await claimTotpStep(active.id, step))) return { error: COPY.invalidCode };
  } else if (!(await consumeRecoveryCode(operator.id, code, "operator"))) {
    return { error: COPY.invalidCode };
  }

  await disableMfa(operator.id, active.id, "operator");
  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "operator.mfa_disabled",
    targetType: "auth",
    targetId: operator.id,
    targetLabel: operator.email,
    detail: "operator TOTP disabled"
  }).catch(() => undefined);

  revalidatePath("/admin/security");
  return { success: true };
}

/**
 * Second step of the operator sign-in.
 *
 * The challenge cookie proves the password was already accepted; this only
 * verifies the factor and then issues the real operator session.
 */
export async function completeOperatorMfaChallenge(
  _previous: OperatorMfaState,
  formData: FormData
): Promise<OperatorMfaState> {
  const challenge = await readOperatorMfaChallenge();
  if (!challenge) return { error: COPY.expired };

  const ipHash = await requestIpHash();
  const limited = await rateLimit(`operator-mfa:${ipHash ?? "unknown"}:${challenge.uid}`, 8, 5 * 60 * 1000);
  if (!limited.ok) return { error: COPY.rateLimited };

  const active = await getActiveMfa(challenge.uid, "operator");
  if (!active) {
    await clearOperatorMfaChallenge();
    return { error: COPY.expired };
  }

  const code = String(formData.get("code") ?? "").trim();
  let accepted = false;
  let method: "totp" | "recovery" = "totp";

  const step = verifyTotp(active.secret, code);
  if (step !== null) accepted = await claimTotpStep(active.id, step);
  if (!accepted) {
    accepted = await consumeRecoveryCode(active.userId, code, "operator");
    method = "recovery";
  }
  if (!accepted) return { error: COPY.invalidCode };

  await clearOperatorMfaChallenge();
  await createOperatorSession(active.userId);

  const operator = await findOperatorById(active.userId);
  await recordAudit({
    actorId: active.userId,
    actorEmail: operator?.email ?? "",
    actorName: operator?.displayName ?? "",
    action: "operator.mfa_success",
    targetType: "auth",
    targetId: active.userId,
    targetLabel: method,
    detail: method === "recovery" ? "operator second factor via recovery code" : "operator second factor via TOTP"
  }).catch(() => undefined);

  redirect("/admin");
}
