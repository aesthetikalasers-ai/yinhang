"use server";

import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { verifyPassword } from "@/lib/auth/password";
import { listUsers, setUserActive, setUserFrozen, updateUserProfile } from "@/lib/auth/store";
import { adjustBalance, getLedger, releaseTransfer, settleTransfer } from "@/lib/ledger/store";
import { createNotices, type NoticeLevel } from "@/lib/notification/store";
import { updateClientControls } from "@/lib/client-controls/store";
import { recordAudit } from "@/lib/audit/store";
import { getTransferRequest, markTransferApproved, markTransferRejected } from "@/lib/transfers/store";
import { getOperator } from "./current";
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

/**
 * Deployment-level operator credentials.
 *
 * A serverless host has no writable `.data/` directory, so `operator:add`
 * cannot be run there. When `ADMIN_EMAIL` and `ADMIN_PASSWORD` are configured
 * the first successful sign-in creates the seat, after which the normal cookie
 * flow takes over. The password is still stored as a scrypt hash — the
 * environment variable is only read at sign-in time.
 */
async function signInWithEnvironment(email: string, password: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const operator = environmentOperator();
  if (!operator) return { ok: false, reason: "unset" };
  if (email !== operator.email) return { ok: false, reason: "mismatch" };
  if (!sameSecret(password, process.env.ADMIN_PASSWORD ?? "")) return { ok: false, reason: "mismatch" };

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

  const operator = await findOperatorByEmail(email);
  const verified = await verifyPassword(password, operator?.passwordHash ?? DUMMY_HASH);

  if (!operator || !verified) {
    const fallback = await signInWithEnvironment(email, password);
    if (fallback.ok) redirect("/admin");
    return { error: "邮箱或密码不正确。" };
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
  revalidatePath("/admin");
  revalidatePath(`/admin/clients/${userId}`);
  revalidatePath("/client");
}

// ---------------------------------------------------------------------------
// Client record maintenance
// ---------------------------------------------------------------------------

const KYC_VALUES = ["not_started", "pending", "verified", "rejected"] as const;
const NOTICE_LEVELS: NoticeLevel[] = ["info", "warning", "critical"];

/** Trimmed form value, or null when the field was submitted empty. */
function optionalText(formData: FormData, key: string): string | null {
  const value = String(formData.get(key) ?? "").trim();
  return value === "" ? null : value;
}

/** Replace a client's profile fields. Empty optional inputs clear the value. */
export async function updateClientProfile(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const userId = String(formData.get("userId") ?? "").trim();
  if (!userId) redirect("/admin?error=client");

  const displayName = String(formData.get("displayName") ?? "").trim();
  if (!displayName) redirect(`/admin/clients/${userId}?error=name`);

  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  const kyc = String(formData.get("kycStatus") ?? "");
  const kycStatus = KYC_VALUES.find((value) => value === kyc);

  try {
    await updateUserProfile(userId, {
      displayName,
      ...(email ? { email } : {}),
      mobile: optionalText(formData, "mobile"),
      dateOfBirth: optionalText(formData, "dateOfBirth"),
      nationality: optionalText(formData, "nationality"),
      countryOfResidence: optionalText(formData, "countryOfResidence"),
      advisor: optionalText(formData, "advisor"),
      riskProfile: optionalText(formData, "riskProfile"),
      preferredLanguage: String(formData.get("preferredLanguage") ?? "").trim() || "English",
      ...(kycStatus ? { kycStatus } : {})
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    redirect(`/admin/clients/${userId}?error=${code === "EMAIL_TAKEN" ? "email" : "profile"}`);
  }

  const controls = await updateClientControls(
    userId,
    {
      segment: String(formData.get("segment") ?? "").trim() || "Private Client",
      mfaEnabled: formData.get("mfaEnabled") === "on",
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
    detail: `KYC ${kycStatus ?? "unchanged"} · segment ${controls.segment} · MFA ${controls.mfaEnabled ? "on" : "off"} · accounts ${controls.accountsFrozen ? "frozen" : "open"} · trading ${controls.tradingFrozen ? "frozen" : "open"}`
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
  const amount = Number(String(formData.get("amount") ?? "").replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) {
    redirect(`/admin/clients/${userId}?error=amount`);
  }
  if (amount > 25_000_000) {
    redirect(`/admin/clients/${userId}?error=amount`);
  }

  const reference = String(formData.get("reference") ?? "").trim();
  if (reference.length < 3) {
    redirect(`/admin/clients/${userId}?error=reference`);
  }

  const ledger = await getLedger(userId);
  const account = ledger.accounts.find((item) => item.id === accountId);

  try {
    await adjustBalance(userId, accountId, direction === "debit" ? -amount : amount, reference);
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
  const request = requestId ? await getTransferRequest(requestId) : null;
  if (!request || request.status !== "PENDING") redirect("/admin/transfers?error=state");
  if (!request.holdTransactionId) redirect("/admin/transfers?error=hold");

  try {
    await settleTransfer(request.clientId, request.holdTransactionId, request.toClientNumber);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const key =
      code === "INSUFFICIENT_FUNDS" ? "funds" : code === "TRANSFER_NOT_PENDING" ? "state" : "settle";
    redirect(`/admin/transfers?error=${key}`);
  }

  await markTransferApproved(request.id, operator.email);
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

  const request = requestId ? await getTransferRequest(requestId) : null;
  if (!request || request.status !== "PENDING") redirect("/admin/transfers?error=state");
  if (!request.holdTransactionId) redirect("/admin/transfers?error=hold");

  try {
    await releaseTransfer(request.clientId, request.holdTransactionId);
  } catch {
    redirect("/admin/transfers?error=release");
  }

  await markTransferRejected(request.id, operator.email, reason);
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

  revalidatePath("/admin");
  revalidatePath("/admin/transfers");
  revalidatePath(`/admin/clients/${request.clientId}`);
  revalidatePath("/client");
  revalidatePath("/client/accounts");
  revalidatePath("/client/transactions");
  redirect("/admin/transfers?ok=rejected");
}

