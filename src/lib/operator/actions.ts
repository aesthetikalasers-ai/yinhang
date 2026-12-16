"use server";

import { timingSafeEqual, createHash } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { validatePassword } from "@/lib/auth/password-policy";
import { hashAddress } from "@/lib/auth/session-utils";
import { clearSignInFailures, openSignIn, recordSignInFailure } from "@/lib/auth/login-guard";
import {
  createUser,
  findUserById,
  listUsers,
  setEmailVerified,
  normalizeEmail,
  setUserActive,
  setUserFrozen,
  setUserPassword,
  updateUserProfile
} from "@/lib/auth/store";
import { adjustBalance, ensureClientAccount, getLedger } from "@/lib/ledger/store";
import { revokeSubjectSessions } from "@/lib/auth/session-store";
import {
  createNotices,
  localeForPreferredLanguage,
  type NoticeLevel
} from "@/lib/notification/store";
import { updateClientControls } from "@/lib/client-controls/store";
import { recordAudit } from "@/lib/audit/store";
import { isDatabaseConfigured } from "@/lib/db";
import { resetMfa } from "@/lib/mfa/store";
import { formatMoney } from "@/lib/format";
import { minorToAmount, parseAmountToMinor } from "@/lib/money";
import { sendClientEvent } from "@/lib/notification/events";
import { approveTransferRequest, getTransferRequest, rejectTransferRequest } from "@/lib/transfers/store";
import { requiresDualApproval } from "./approval-policy";
import { addSupportAgent, listSupportAgents, removeSupportAgent, type SupportAgent } from "@/lib/support/agents";
import { issueAuthToken } from "@/lib/auth/auth-tokens";
import { appUrl, mailerConfigured, sendMail } from "@/lib/email/mailer";
import { maskEmail } from "@/lib/mask";
import {
  claimApproval,
  createApproval,
  findOpenApproval,
  finishApproval,
  releaseApproval,
  rejectPendingApproval
} from "./approvals";
import { getOperator } from "./current";
import { sendVerificationEmail } from "@/lib/auth/verification";
import { verifyCopyFor } from "@/lib/i18n/verify-copy";
import { createOperatorMfaChallenge } from "./mfa-challenge";
import { hasActiveMfa } from "@/lib/mfa/store";
import { createOperatorSession, destroyOperatorSession } from "./session";
import { environmentOperator, findOperatorByEmail, normalizeOperatorEmail } from "./store";

export type OperatorAuthState = { error: string } | null;

const DUMMY_HASH = `scrypt$${"0".repeat(32)}$${"0".repeat(128)}`;

/** Constant-time string compare, so a wrong password cannot be timed. */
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

function lockoutMessage(retryAfterMs: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterMs / 60_000));
  return `尝试次数过多，请在 ${minutes} 分钟后重试。`;
}

/**
 * Deployment-level operator credentials.
 *
 * A serverless host has no writable `.data/` directory, so `operator:add`
 * cannot be run there. When `ADMIN_EMAIL` and `ADMIN_PASSWORD` are configured
 * the first successful sign-in creates the seat, after which the normal cookie
 * flow takes over. The password is still stored as a scrypt hash — the
 * environment variable is only read at sign-in time.
 *
 * Deliberately not exported: this file is a `"use server"` module, so every
 * exported function becomes an action the browser can invoke. Keeping this
 * helper module-local means the environment password can only be tried through
 * `operatorSignIn`, which throttles and audits the attempt.
 */
async function signInWithEnvironment(
  email: string,
  password: string
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const operator = environmentOperator();
  if (!operator) return { ok: false, reason: "unset" };
  if (email !== operator.email) return { ok: false, reason: "mismatch" };
  if (!sameSecret(password, process.env.ADMIN_PASSWORD ?? "")) return { ok: false, reason: "mismatch" };

  if (isDatabaseConfigured() && (await hasActiveMfa(operator.id, "operator"))) {
    await createOperatorMfaChallenge(operator.id);
    redirect("/admin/mfa");
  }

  await createOperatorSession(operator.id);
  return { ok: true };
}

export async function operatorSignIn(
  _previous: OperatorAuthState,
  formData: FormData
): Promise<OperatorAuthState> {
  const email = normalizeOperatorEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: "请输入邮箱与密码。" };

  // The console owns the whole client base behind one seat: throttle before any
  // hash run, and lock the address + email pair after five wrong passwords.
  const ipHash = await requestIpHash();
  const gate = await openSignIn("operator", ipHash, email);
  if (!gate.ok) return { error: lockoutMessage(gate.retryAfterMs) };

  const operator = await findOperatorByEmail(email);
  const verified = await verifyPassword(password, operator?.passwordHash ?? DUMMY_HASH);

  if (!operator || !verified) {
    const fallback = await signInWithEnvironment(email, password);
    if (fallback.ok) {
      await clearSignInFailures("operator", email);
      redirect("/admin");
    }
    await recordSignInFailure("operator", ipHash, email);
    return { error: "邮箱或密码不正确。" };
  }

  await clearSignInFailures("operator", email);

  // Highest-privilege surface: a password alone is not enough once enrolled.
  if (isDatabaseConfigured() && (await hasActiveMfa(operator.id, "operator"))) {
    await createOperatorMfaChallenge(operator.id);
    redirect("/admin/mfa");
  }

  await createOperatorSession(operator.id);
  redirect("/admin");
}

export async function operatorSignOut(): Promise<void> {
  await destroyOperatorSession();
  redirect("/admin/login");
}

export async function freezeClient(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const userId = String(formData.get("userId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();

  if (!userId) redirect("/admin?error=client");
  if (!reason) redirect("/admin?error=reason");

  await setUserFrozen(userId, reason);
  // A freeze must take effect immediately, not when the current cookie expires:
  // every session of the client is revoked before the operator sees the result.
  await revokeSubjectSessions(userId, "client");
  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "client.freeze",
    targetType: "client",
    targetId: userId,
    targetLabel: userId,
    detail: reason
  });
  await sendClientEvent(userId, "account.frozen", { reason });
  revalidatePath("/admin");
  revalidatePath(`/admin/clients/${userId}`);
  revalidatePath("/client");
}

export async function unfreezeClient(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const userId = String(formData.get("userId") ?? "").trim();
  if (!userId) redirect("/admin?error=client");

  await setUserActive(userId);
  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "client.unfreeze",
    targetType: "client",
    targetId: userId,
    targetLabel: userId,
    detail: "Access restored"
  });
  await sendClientEvent(userId, "account.unfrozen");
  revalidatePath("/admin");
  revalidatePath(`/admin/clients/${userId}`);
  revalidatePath("/client");
}

/**
 * Open a client account on the client's behalf.
 *
 * The address still has to be proven: the operator may have met the client, but
 * a mistyped mailbox silently swallows every password reset and statement, so a
 * verification link goes out and the record stays unverified until it is used.
 * An optional opening deposit is posted in the same step.
 */
export async function openClientAccount(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const displayName = String(formData.get("displayName") ?? "").trim();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const requestedLanguage = String(formData.get("preferredLanguage") ?? "").trim();
  const preferredLanguage = ["English", "中文（简体）", "日本語", "Español"].includes(requestedLanguage)
    ? requestedLanguage
    : "English";

  if (displayName.length < 2) redirect("/admin/clients/new?error=name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) redirect("/admin/clients/new?error=email");
  if (password !== confirmPassword) redirect("/admin/clients/new?error=mismatch");

  const rule = validatePassword(password, { email, displayName });
  if (rule) redirect(`/admin/clients/new?error=${rule.toLowerCase()}`);

  let created;
  try {
    created = await createUser({
      email,
      displayName,
      passwordHash: await hashPassword(password),
      preferredLanguage
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    redirect(`/admin/clients/new?error=${(code === "EMAIL_TAKEN" || code === "IDENTITY_TAKEN") ? "taken" : "generic"}`);
  }

  // With mail configured the address has to be proven like any other sign-up:
  // the record stays unverified until the client opens the emailed link, and the
  // desk sees 待验证 in the meantime. Without a mailer there is nothing to prove
  // the address against, so the in-person check stands — leaving the record
  // unverified there would be a dead end nobody could resolve.
  let mailSent = false;
  if (mailerConfigured()) {
    try {
      await sendVerificationEmail(
        created,
        verifyCopyFor(localeForPreferredLanguage(created.preferredLanguage)),
        null
      );
      mailSent = true;
    } catch (error) {
      console.error(
        "[admin] verification mail failed:",
        error instanceof Error ? error.message : error
      );
    }
  } else {
    await setEmailVerified(created.id, new Date().toISOString());
  }

  const account = await ensureClientAccount(created.id);

  // Optional opening deposit; errors surface on the client page, never here.
  const amountMinor = parseAmountToMinor(formData.get("amount"), {
    allowZero: true,
    maxMinor: 25_000_000 * 100
  });
  if (amountMinor && amountMinor > 0) {
    const reference = String(formData.get("reference") ?? "").trim() || "Opening deposit";
    await adjustBalance(created.id, account.id, minorToAmount(amountMinor), reference).catch((error) => {
      console.error("[admin] opening deposit failed:", error instanceof Error ? error.message : error);
    });
  }

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "client.create",
    targetType: "client",
    targetId: created.id,
    targetLabel: `${displayName} <${email}>`,
    detail: `账户由运营代为开立 · ${created.clientNumber}${
      amountMinor && amountMinor > 0 ? ` · 初始入资 ${minorToAmount(amountMinor)}` : ""
    }`
  });

  revalidatePath("/admin");
  redirect(`/admin/clients/${created.id}?ok=created${mailSent ? "" : "&warn=mail"}`);
}

/** Re-issues the verification link for a client whose address is still unproven. */
export async function resendClientVerification(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const userId = String(formData.get("userId") ?? "").trim();
  if (!userId) redirect("/admin?error=client");

  const user = await findUserById(userId);
  if (!user) redirect("/admin?error=client");
  if (user.emailVerifiedAt) redirect(`/admin/clients/${userId}?ok=verified`);

  try {
    await sendVerificationEmail(
      user,
      verifyCopyFor(localeForPreferredLanguage(user.preferredLanguage)),
      null
    );
  } catch (error) {
    console.error(
      "[admin] verification mail failed:",
      error instanceof Error ? error.message : error
    );
    redirect(`/admin/clients/${userId}?error=mail`);
  }

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "client.verification_resent",
    targetType: "client",
    targetId: user.id,
    targetLabel: user.email,
    detail: "verification link re-issued by the desk"
  });

  revalidatePath(`/admin/clients/${userId}`);
  redirect(`/admin/clients/${userId}?ok=verifysent`);
}

/** Operator escape hatch for a lost authenticator.
 *
 * Clears every enrolled factor and recovery code; the client signs in with the
 * password only and can enrol again. The secret is never shown to the operator,
 * and the reason is written to the audit trail.
 */
export async function resetClientMfa(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const userId = String(formData.get("userId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  if (!userId) redirect("/admin?error=client");
  if (reason.length < 3) redirect(`/admin/clients/${userId}?error=reason`);
  if (!isDatabaseConfigured()) redirect(`/admin/clients/${userId}?error=mfa`);

  const count = await resetMfa(userId);
  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "client.mfa_reset",
    targetType: "client",
    targetId: userId,
    targetLabel: userId,
    detail: `${count} method(s) disabled · ${reason}`
  });
  revalidatePath(`/admin/clients/${userId}`);
  revalidatePath("/client/settings");
  revalidatePath("/client/settings/mfa");
  redirect(`/admin/clients/${userId}?ok=mfa`);
}

/**
 * Issues a password reset link for a client.
 *
 * The desk never sets or sees a password: it mints the same single-use,
 * 45-minute token the self-service flow uses, emails it to the address on file,
 * and records who asked and why. When no mailer is configured the link comes
 * back once, for the operator to hand over through a verified channel.
 *
 * Redeeming the link rotates the password and revokes the client's other
 * sessions, so a stuck cookie stops working at that moment.
 */
export type ClientPasswordResetState =
  | { error?: string; success?: string; link?: string }
  | null;

export async function issueClientPasswordReset(
  _previous: ClientPasswordResetState,
  formData: FormData
): Promise<ClientPasswordResetState> {
  const operator = await getOperator();
  if (!operator) return { error: "会话已过期，请重新登录后台。" };

  const userId = String(formData.get("userId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  if (!userId) return { error: "缺少客户标识。" };
  if (reason.length < 3) return { error: "请填写操作原因（至少 3 个字符）。" };

  const user = await findUserById(userId);
  if (!user) return { error: "未找到该客户。" };

  // `appUrl()` refuses to guess in production: a reset link pointing at
  // localhost is worse than a visible failure. Report it in the card instead of
  // letting the action throw and take the whole record down with it.
  let base: string;
  try {
    base = appUrl();
  } catch {
    return {
      error: "未配置 APP_URL，无法生成重置链接。请先在部署环境设置 APP_URL（例如 https://portal.example.com）后重试。"
    };
  }

  const token = await issueAuthToken({
    userId: user.id,
    purpose: "PASSWORD_RESET",
    ttlMs: 45 * 60 * 1000,
    requestIpHash: null
  });
  const link = `${base}/reset-password?token=${encodeURIComponent(token)}`;

  let delivered = false;
  try {
    await sendMail({
      to: user.email,
      subject: "重置登录密码 · Mizuho Private Bank",
      text: `我们收到了重置登录密码的申请。请在 45 分钟内打开以下链接设置新密码；如非本人操作，请忽略本邮件并联系专属客服团队。

${link}`
    });
    delivered = mailerConfigured();
  } catch (error) {
    console.error(
      "[operator] password reset mail failed:",
      error instanceof Error ? error.message : error
    );
  }

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "client.password_reset_issued",
    targetType: "client",
    targetId: user.id,
    targetLabel: user.email,
    detail: delivered ? `link emailed · ${reason}` : `link issued for manual hand-over · ${reason}`
  });

  return delivered
    ? { success: `重置链接已发送至 ${maskEmail(user.email)}，45 分钟内有效，仅可使用一次。` }
    : {
        success: `邮件服务未配置，请通过已核验的渠道把下面的链接转交客户（${maskEmail(user.email)}）。`,
        link
      };
}

/** Password-rule codes, in the console's language. */
const PASSWORD_RULE_MESSAGES: Record<string, string> = {
  TOO_SHORT: "密码至少 10 个字符。",
  TOO_LONG: "密码过长。",
  SAME_AS_CURRENT: "新密码不能与当前密码相同。",
  CONTAINS_IDENTITY: "密码不能包含客户邮箱或姓名。"
};

/**
 * Set a client's password directly, with no email in the path.
 *
 * The desk needs this when mail is unconfigured or the client cannot receive
 * the message: a verified phone call must be enough to restore access. Every
 * existing session of that client is revoked, so a reset also evicts whoever
 * was signed in with the old password.
 */
export async function setClientPassword(
  _previous: ClientPasswordResetState,
  formData: FormData
): Promise<ClientPasswordResetState> {
  const operator = await getOperator();
  if (!operator) return { error: "会话已过期，请重新登录后台。" };

  const userId = String(formData.get("userId") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (!userId) return { error: "缺少客户标识。" };
  if (password !== confirm) return { error: "两次输入的密码不一致。" };
  if (reason.length < 3) return { error: "请填写操作原因（至少 3 个字符）。" };

  const user = await findUserById(userId);
  if (!user) return { error: "未找到该客户。" };

  const rule = validatePassword(password, { email: user.email, displayName: user.displayName });
  if (rule) return { error: PASSWORD_RULE_MESSAGES[rule] ?? "密码不符合要求。" };

  await setUserPassword(user.id, await hashPassword(password));
  // The old password may be in someone else's hands; a reset signs everyone out.
  await revokeSubjectSessions(user.id, "client");

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "client.password_set",
    targetType: "client",
    targetId: user.id,
    targetLabel: user.email,
    detail: `password set by operator · sessions revoked · ${reason}`
  });

  revalidatePath(`/admin/clients/${userId}`);
  return { success: `已直接设置新密码，${maskEmail(user.email)} 的所有登录会话已失效，请通过已核验的渠道告知客户。` };
}

// ---------------------------------------------------------------------------
// Client record maintenance
// ---------------------------------------------------------------------------

const NOTICE_LEVELS: NoticeLevel[] = ["info", "warning", "critical"];

/** Trimmed form value, or null when the field was submitted empty. */
function optionalText(formData: FormData, key: string): string | null {
  const value = String(formData.get(key) ?? "").trim();
  return value === "" ? null : value;
}

/** Replace a client's profile fields. Empty optional inputs clear the value. */
/**
 * Dedicated support-agent assignment from the support desk. Only the
 * `supportAgent` field changes, so a reassignment never touches the rest of the
 * client record.
 */
export async function assignSupportAgentAction(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const userId = String(formData.get("userId") ?? "").trim();
  const supportAgent = String(formData.get("supportAgent") ?? "").trim();
  if (!userId) redirect("/admin/support-agents?error=client");

  try {
    await updateUserProfile(userId, { supportAgent: supportAgent || null });
  } catch {
    redirect("/admin/support-agents?error=supportAgent");
  }

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "client.support_agent",
    targetType: "client",
    targetId: userId,
    targetLabel: userId,
    detail: supportAgent ? `support agent → ${supportAgent}` : "support agent cleared"
  }).catch(() => undefined);

  revalidatePath("/admin/support-agents");
  revalidatePath("/admin");
  revalidatePath(`/admin/clients/${userId}`);
  redirect("/admin/support-agents?ok=supportAgent");
}

/** Add a name to the support-agent roster shown on the assignment desk. */
export async function addSupportAgentAction(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect("/admin/support-agents?error=agentName");

  let created: SupportAgent;
  try {
    created = await addSupportAgent(name);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    redirect(`/admin/support-agents?error=${code === "NAME_TAKEN" ? "agentTaken" : "agentName"}`);
  }

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "support.agent.add",
    targetType: "support",
    targetId: created.id,
    targetLabel: created.name,
    detail: "support agent added"
  }).catch(() => undefined);

  revalidatePath("/admin/support-agents");
  redirect("/admin/support-agents?ok=agent");
}

/** Remove an unused roster entry; an agent holding clients must be emptied first. */
export async function removeSupportAgentAction(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const id = String(formData.get("agentId") ?? "").trim();
  if (!id) redirect("/admin/support-agents?error=agentName");

  const agents = await listSupportAgents();
  const agent = agents.find((item) => item.id === id);
  if (!agent) redirect("/admin/support-agents?error=agentName");

  const users = await listUsers();
  if (users.some((user) => (user.supportAgent?.trim() ?? "") === agent.name)) {
    redirect("/admin/support-agents?error=agentInUse");
  }

  await removeSupportAgent(id);

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "support.agent.remove",
    targetType: "support",
    targetId: id,
    targetLabel: agent.name,
    detail: "support agent removed"
  }).catch(() => undefined);

  revalidatePath("/admin/support-agents");
  redirect("/admin/support-agents?ok=agentRemoved");
}

export async function updateClientProfile(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const userId = String(formData.get("userId") ?? "").trim();
  if (!userId) redirect("/admin?error=client");

  const displayName = String(formData.get("displayName") ?? "").trim();
  if (!displayName) redirect(`/admin/clients/${userId}?error=name`);

  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  try {
    await updateUserProfile(userId, {
      displayName,
      ...(email ? { email } : {}),
      mobile: optionalText(formData, "mobile"),
      dateOfBirth: optionalText(formData, "dateOfBirth"),
      nationality: optionalText(formData, "nationality"),
      countryOfResidence: optionalText(formData, "countryOfResidence"),
      supportAgent: optionalText(formData, "supportAgent"),
      riskProfile: optionalText(formData, "riskProfile"),
      preferredLanguage: String(formData.get("preferredLanguage") ?? "").trim() || "English"
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    redirect(`/admin/clients/${userId}?error=${(code === "EMAIL_TAKEN" || code === "IDENTITY_TAKEN") ? "email" : "profile"}`);
  }

  const controls = await updateClientControls(
    userId,
    {
      segment: String(formData.get("segment") ?? "").trim() || "Private Client",
      accountsFrozen: formData.get("accountsFrozen") === "on",
      tradingFrozen: formData.get("tradingFrozen") === "on",
      restrictionReason: optionalText(formData, "restrictionReason")
    },
    operator.email
  );

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "client.profile.update",
    targetType: "client",
    targetId: userId,
    targetLabel: displayName,
    detail: `segment ${controls.segment} · accounts ${controls.accountsFrozen ? "frozen" : "open"} · trading ${controls.tradingFrozen ? "frozen" : "open"}`
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/clients/${userId}`);
  revalidatePath("/client");
  revalidatePath("/client/profile");
  revalidatePath("/client/settings");
  revalidatePath("/client/accounts");
  revalidatePath("/client/holdings");
  revalidatePath("/client/portfolio");
  redirect(`/admin/clients/${userId}?ok=profile`);
}

/** Credit or debit one of the client's accounts. */
export async function adjustClientBalance(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const userId = String(formData.get("userId") ?? "").trim();
  const accountId = String(formData.get("accountId") ?? "").trim();
  if (!userId) redirect("/admin?error=client");
  if (!accountId) redirect(`/admin/clients/${userId}?error=account`);

  const direction = String(formData.get("direction") ?? "credit") === "debit" ? "debit" : "credit";
  const amountMinor = parseAmountToMinor(formData.get("amount"), {
    allowZero: false,
    maxMinor: 25_000_000 * 100
  });
  if (amountMinor === null) {
    redirect(`/admin/clients/${userId}?error=amount`);
  }
  const amount = minorToAmount(amountMinor);

  const reference = String(formData.get("reference") ?? "").trim().slice(0, 200);

  const ledger = await getLedger(userId);
  const account = ledger.accounts.find((item) => item.id === accountId);
  const signedAmount = direction === "debit" ? -amount : amount;
  const currency = account?.currency ?? "USD";

  if (requiresDualApproval(amount, currency, "BALANCE_ADJUSTMENT")) {
    const targetId = `adjust:${createHash("sha256")
      .update(`${userId}|${accountId}|${signedAmount.toFixed(2)}|${reference}`)
      .digest("hex")
      .slice(0, 32)}`;

    const existing = await findOpenApproval("BALANCE_ADJUSTMENT", targetId);
    if (existing) {
      redirect(`/admin/clients/${userId}?error=approvalwait`);
    }

    const approval = await createApproval({
      type: "BALANCE_ADJUSTMENT",
      targetId,
      payload: { userId, accountId, amount: signedAmount, reference },
      amount,
      currency,
      requestedById: operator.id,
      requestedByName: operator.displayName
    });

    await recordAudit({
      actorId: operator.id,
      actorEmail: operator.email,
      actorName: operator.displayName,
      action: "approval.request",
      targetType: "approval",
      targetId: approval.id,
      targetLabel: `${direction} ${amount.toFixed(2)} ${currency}`,
      detail: "balance adjustment above dual-approval threshold"
    }).catch(() => undefined);

    revalidatePath("/admin/approvals");
    redirect(`/admin/clients/${userId}?ok=approval`);
  }

  try {
    await adjustBalance(userId, accountId, signedAmount, reference);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const key =
      code === "INSUFFICIENT_FUNDS" ? "funds" : code === "ACCOUNT_NOT_FOUND" ? "account" : "balance";
    redirect(`/admin/clients/${userId}?error=${key}`);
  }

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: direction === "debit" ? "account.debit" : "account.credit",
    targetType: "account",
    targetId: accountId,
    targetLabel: account ? `${account.maskedNumber} ${account.currency}` : accountId,
    detail: `${direction === "debit" ? "-" : "+"}${amount.toFixed(2)} ${account?.currency ?? ""} · ${reference}`
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/clients/${userId}`);
  revalidatePath("/client");
  revalidatePath("/client/accounts");
  revalidatePath("/client/transactions");
  revalidatePath("/client/holdings");
  redirect(`/admin/clients/${userId}?ok=balance`);
}

/**
 * Publish a notice. It is fanned out to the selected client, or to every
 * client, and shown as a dialog the next time they load the portal.
 */
export async function sendNotice(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const levelRaw = String(formData.get("level") ?? "info");
  const level = NOTICE_LEVELS.find((value) => value === levelRaw) ?? "info";
  const audience = String(formData.get("audience") ?? "all");

  const userId = String(formData.get("userId") ?? "").trim();
  const back = audience === "one" && userId ? `/admin/clients/${userId}` : "/admin";

  if (!title || !body) redirect(`${back}?error=notice`);

  const ownerIds =
    audience === "one" && userId ? [userId] : (await listUsers()).map((user) => user.id);

  const sent = await createNotices({ ownerIds, title, body, level, createdBy: operator.email });

  revalidatePath("/admin");
  if (userId) revalidatePath(`/admin/clients/${userId}`);
  revalidatePath("/client");
  redirect(`${back}?ok=notice&n=${sent}`);
}

/**
 * Approve a pending transfer: settle the hold, credit the recipient and mark
 * the request approved. The ledger move is atomic; the request status is written
 * only after the money has moved.
 */
export async function approveTransfer(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const requestId = String(formData.get("requestId") ?? "").trim();
  if (!requestId) redirect("/admin/transfers?error=state");

  const pendingRequest = await getTransferRequest(requestId);
  if (!pendingRequest || pendingRequest.status !== "PENDING") {
    redirect("/admin/transfers?error=state");
  }

  // Above the threshold a second, different operator has to confirm.
  if (requiresDualApproval(pendingRequest.amount, pendingRequest.currency)) {
    const open = await findOpenApproval("TRANSFER", requestId);

    if (!open) {
      const approval = await createApproval({
        type: "TRANSFER",
        targetId: requestId,
        payload: {
          requestId,
          clientNumber: pendingRequest.clientNumber,
          toClientNumber: pendingRequest.toClientNumber,
          reference: pendingRequest.reference
        },
        amount: pendingRequest.amount,
        currency: pendingRequest.currency,
        requestedById: operator.id,
        requestedByName: operator.displayName
      });

      await recordAudit({
        actorId: operator.id,
        actorEmail: operator.email,
        actorName: operator.displayName,
        action: "approval.request",
        targetType: "approval",
        targetId: approval.id,
        targetLabel: `${pendingRequest.clientNumber} → ${pendingRequest.toClientNumber}`,
        detail: `${pendingRequest.amount.toFixed(2)} ${pendingRequest.currency} · second approver required`
      }).catch(() => undefined);

      revalidatePath("/admin/approvals");
      redirect("/admin/transfers?ok=approval");
    }

    if (open.requestedById === operator.id) redirect("/admin/transfers?error=selfapprove");
    if (open.status === "PROCESSING") redirect("/admin/transfers?error=processing");

    const claimed = await claimApproval(open.id, operator.id, operator.displayName);
    if (!claimed) redirect("/admin/transfers?error=claim");

    const decision = await approveTransferRequest(requestId, operator.email);
    if (!decision.ok) {
      await releaseApproval(open.id);
      const key =
        decision.error === "FUNDS"
          ? "funds"
          : decision.error === "HOLD"
            ? "hold"
            : decision.error === "STATE"
              ? "state"
              : "settle";
      redirect(`/admin/transfers?error=${key}`);
    }

    await finishApproval(open.id, "APPROVED", null);
    const request = decision.request;

    await recordAudit({
      actorId: operator.id,
      actorEmail: operator.email,
      actorName: operator.displayName,
      action: "approval.confirm",
      targetType: "approval",
      targetId: open.id,
      targetLabel: `${request.clientNumber} → ${request.toClientNumber}`,
      detail: `second approver · ${request.amount.toFixed(2)} ${request.currency}`
    }).catch(() => undefined);

    await recordAudit({
      actorId: operator.id,
      actorEmail: operator.email,
      actorName: operator.displayName,
      action: "transfer.approve",
      targetType: "transfer",
      targetId: request.id,
      targetLabel: `${request.clientNumber} → ${request.toClientNumber}`,
      detail: `${request.amount.toFixed(2)} ${request.currency} · ${request.reference || "no reference"}`
    });

    await sendClientEvent(request.clientId, "transfer.settled", {
      amount: formatMoney(request.amount, request.currency),
      reference: request.reference
    });

    revalidatePath("/admin");
    revalidatePath("/admin/transfers");
    revalidatePath("/admin/approvals");
    revalidatePath(`/admin/clients/${request.clientId}`);
    revalidatePath("/client");
    revalidatePath("/client/accounts");
    revalidatePath("/client/transactions");
    redirect("/admin/transfers?ok=approved");
  }

  // Settlement and "APPROVED" are one commit, so a crash in between can no
  // longer leave money moved but the request still pending.
  const decision = await approveTransferRequest(requestId, operator.email);
  if (!decision.ok) {
    const key =
      decision.error === "FUNDS"
        ? "funds"
        : decision.error === "HOLD"
          ? "hold"
          : decision.error === "STATE"
            ? "state"
            : "settle";
    redirect(`/admin/transfers?error=${key}`);
  }
  const request = decision.request;
  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "transfer.approve",
    targetType: "transfer",
    targetId: request.id,
    targetLabel: `${request.clientNumber} → ${request.toClientNumber}`,
    detail: `${request.amount.toFixed(2)} ${request.currency} · ${request.reference || "no reference"}`
  });

  await sendClientEvent(request.clientId, "transfer.settled", {
    amount: formatMoney(request.amount, request.currency),
    reference: request.reference
  });

  revalidatePath("/admin");
  revalidatePath("/admin/transfers");
  revalidatePath(`/admin/clients/${request.clientId}`);
  revalidatePath("/client");
  revalidatePath("/client/accounts");
  revalidatePath("/client/transactions");
  redirect("/admin/transfers?ok=approved");
}

/** Reject a pending transfer and release the hold back to available cash. */
export async function rejectTransfer(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const requestId = String(formData.get("requestId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  if (!reason) redirect("/admin/transfers?error=reason");
  if (!requestId) redirect("/admin/transfers?error=state");

  // Releasing the hold and marking the request REJECTED happen in one commit.
  const decision = await rejectTransferRequest(requestId, operator.email, reason);
  if (!decision.ok) {
    redirect(`/admin/transfers?error=${decision.error === "STATE" ? "state" : "release"}`);
  }
  const request = decision.request;

  const open = await findOpenApproval("TRANSFER", requestId);
  if (open && open.status === "PENDING") {
    await rejectPendingApproval(open.id, operator.id, operator.displayName, reason).catch(
      () => undefined
    );
  }

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "transfer.reject",
    targetType: "transfer",
    targetId: request.id,
    targetLabel: `${request.clientNumber} → ${request.toClientNumber}`,
    detail: `${request.amount.toFixed(2)} ${request.currency} · ${reason}`
  });

  await sendClientEvent(request.clientId, "transfer.rejected", {
    amount: formatMoney(request.amount, request.currency),
    reason
  });

  revalidatePath("/admin");
  revalidatePath("/admin/transfers");
  revalidatePath(`/admin/clients/${request.clientId}`);
  revalidatePath("/client");
  revalidatePath("/client/accounts");
  revalidatePath("/client/transactions");
  redirect("/admin/transfers?ok=rejected");
}

