"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { verifyPassword } from "@/lib/auth/password";
import { listUsers, setUserActive, setUserFrozen, updateUserProfile } from "@/lib/auth/store";
import { adjustBalance } from "@/lib/ledger/store";
import { createNotices, type NoticeLevel } from "@/lib/notification/store";
import { getOperator } from "./current";
import { createOperatorSession, destroyOperatorSession } from "./session";
import { findOperatorByEmail, normalizeOperatorEmail } from "./store";

export type OperatorAuthState = { error: string } | null;

const DUMMY_HASH = `scrypt$${"0".repeat(32)}$${"0".repeat(128)}`;

export async function operatorSignIn(
  _previous: OperatorAuthState,
  formData: FormData
): Promise<OperatorAuthState> {
  const email = normalizeOperatorEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: "Enter your email address and password." };

  const operator = await findOperatorByEmail(email);
  const verified = await verifyPassword(password, operator?.passwordHash ?? DUMMY_HASH);

  if (!operator || !verified) return { error: "Email or password is incorrect." };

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

  revalidatePath("/admin");
  revalidatePath(`/admin/clients/${userId}`);
  revalidatePath("/client/profile");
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

  try {
    await adjustBalance(
      userId,
      accountId,
      direction === "debit" ? -amount : amount,
      String(formData.get("reference") ?? "")
    );
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const key =
      code === "INSUFFICIENT_FUNDS" ? "funds" : code === "ACCOUNT_NOT_FOUND" ? "account" : "balance";
    redirect(`/admin/clients/${userId}?error=${key}`);
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/clients/${userId}`);
  revalidatePath("/client");
  revalidatePath("/client/accounts");
  revalidatePath("/client/transactions");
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
