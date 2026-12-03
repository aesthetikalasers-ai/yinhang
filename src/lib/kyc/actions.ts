"use server";

/**
 * KYC transitions.
 *
 * The client submits; the operator decides. Both paths write a status event and
 * an audit entry, and both re-read the actor from the signed session instead of
 * trusting a form field.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordAudit } from "@/lib/audit/store";
import { findUserById } from "@/lib/auth/store";
import { getSessionUser } from "@/lib/auth/user";
import { appUrl, sendMail } from "@/lib/email/mailer";
import { kycCopyFor } from "@/lib/i18n/kyc-copy";
import { getOperator } from "@/lib/operator/current";
import { parseDecision } from "./policy";
import { reviewKyc, submitKyc } from "./store";

export type KycActionState = { error?: string; success?: "submitted" } | null;

const LANGUAGE_TO_LOCALE: Record<string, string> = {
  English: "en",
  "English (UK)": "en",
  "中文（简体）": "zh",
  "日本語": "ja",
  "Español": "es"
};

/**
 * Best-effort status email. A mail outage must never roll back a decision that
 * is already committed, so failures are logged only.
 */
async function notifyClient(clientId: string, status: string, note: string): Promise<void> {
  const client = await findUserById(clientId).catch(() => null);
  if (!client) return;

  const copy = kycCopyFor(LANGUAGE_TO_LOCALE[client.preferredLanguage] ?? "en");
  const label = copy.status[status as keyof typeof copy.status] ?? status;

  await sendMail({
    to: client.email,
    subject: `KYC · ${label}`,
    text: `${copy.title}\n\n${label}${note ? `\n\n${note}` : ""}\n\n${appUrl()}/client/kyc`
  }).catch((error: unknown) => {
    console.error(
      "[kyc] status email failed:",
      error instanceof Error ? error.message : error
    );
  });
}

export async function submitKycAction(_previous: KycActionState): Promise<KycActionState> {
  void _previous;
  const user = await getSessionUser();
  if (!user) redirect("/");

  let result;
  try {
    result = await submitKyc(user.id, { id: user.id, name: user.displayName });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    return { error: code || "KYC_INVALID_STATUS" };
  }

  await recordAudit({
    actorId: user.id,
    actorEmail: user.email,
    actorName: user.displayName,
    action: "kyc.submit",
    targetType: "kyc",
    targetId: user.id,
    targetLabel: user.clientNumber,
    detail: `${result.fromStatus} → ${result.toStatus}`
  }).catch(() => undefined);

  await notifyClient(user.id, result.toStatus, "");

  revalidatePath("/client/kyc");
  revalidatePath("/admin");
  return { success: "submitted" };
}

export async function reviewKycAction(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const clientId = String(formData.get("clientId") ?? "").trim();
  const decision = parseDecision(String(formData.get("decision") ?? ""));
  const note = String(formData.get("note") ?? "").trim();
  const expiryRaw = String(formData.get("expiresAt") ?? "").trim();

  if (!clientId) redirect("/admin?error=client");
  if (!decision) redirect(`/admin/clients/${clientId}?error=kyc`);

  let documentExpiresAt: Date | null = null;
  if (expiryRaw) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryRaw)) {
      redirect(`/admin/clients/${clientId}?error=kycdate`);
    }
    const parsed = new Date(`${expiryRaw}T23:59:59.999Z`);
    if (Number.isNaN(parsed.getTime())) redirect(`/admin/clients/${clientId}?error=kycdate`);
    documentExpiresAt = parsed;
  }

  if (decision !== "APPROVE" && note.length < 3) {
    redirect(`/admin/clients/${clientId}?error=kycnote`);
  }

  let result;
  try {
    result = await reviewKyc({
      clientId,
      decision,
      note,
      operator: { id: operator.id, name: operator.displayName, email: operator.email },
      documentExpiresAt
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const key =
      code === "KYC_INVALID_STATUS"
        ? "kycstate"
        : code === "KYC_DOCUMENT_EXPIRED"
          ? "kycexpired"
          : "kyc";
    redirect(`/admin/clients/${clientId}?error=${key}`);
  }

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: `kyc.${decision.toLowerCase()}`,
    targetType: "kyc",
    targetId: clientId,
    targetLabel: clientId,
    detail: `${result.fromStatus} → ${result.toStatus}${note ? ` · ${note.slice(0, 300)}` : ""}`
  }).catch(() => undefined);

  await notifyClient(clientId, result.toStatus, note);

  revalidatePath("/admin");
  revalidatePath(`/admin/clients/${clientId}`);
  revalidatePath("/client/kyc");
  revalidatePath("/client");
  redirect(`/admin/clients/${clientId}?ok=kyc`);
}