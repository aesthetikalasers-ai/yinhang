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
import { reviewKyc, submitKyc, updateKycIdentity } from "./store";

export type KycActionState = { error?: string; success?: "submitted" | "saved" } | null;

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

export async function saveKycIdentityAction(
  _previous: KycActionState,
  formData: FormData
): Promise<KycActionState> {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const input = {
    displayName: String(formData.get("displayName") ?? "").trim(),
    dateOfBirth: String(formData.get("dateOfBirth") ?? "").trim(),
    nationality: String(formData.get("nationality") ?? "").trim(),
    countryOfResidence: String(formData.get("countryOfResidence") ?? "").trim()
  };
  if (!input.displayName || !input.dateOfBirth || !input.nationality || !input.countryOfResidence) {
    return { error: "KYC_IDENTITY_REQUIRED" };
  }

  try {
    await updateKycIdentity(user.id, input);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    return { error: code || "KYC_INVALID_STATUS" };
  }

  // The name is shown in the header, the greeting and the profile, so every
  // page that renders it has to be refreshed, not just the KYC page.
  revalidatePath("/client/kyc");
  revalidatePath("/client");
  revalidatePath("/client/profile");
  return { success: "saved" };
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
  // The review can start from the queue instead of the client file; only an
  // internal console path is honoured, so the field cannot be used as a redirect.
  const requestedReturn = String(formData.get("returnTo") ?? "").trim();
  const returnTo = requestedReturn.startsWith("/admin") ? requestedReturn : `/admin/clients/${clientId}`;
  // Only builds the path: `redirect` itself must be called directly so TypeScript
  // sees it terminate the branch and keeps the values below narrowed.
  const backPath = (query: string) => `${returnTo}${query}`;

  if (!clientId) redirect("/admin?error=client");
  if (!decision) redirect(backPath("?error=kyc"));

  let documentExpiresAt: Date | null = null;
  if (expiryRaw) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryRaw)) {
      redirect(backPath("?error=kycdate"));
    }
    const parsed = new Date(`${expiryRaw}T23:59:59.999Z`);
    if (Number.isNaN(parsed.getTime())) redirect(backPath("?error=kycdate"));
    documentExpiresAt = parsed;
  }

  if (decision !== "APPROVE" && note.length < 3) {
    redirect(backPath("?error=kycnote"));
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
    redirect(backPath(`?error=${key}`));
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
  revalidatePath("/admin/kyc");
  revalidatePath(`/admin/clients/${clientId}`);
  revalidatePath("/client/kyc");
  revalidatePath("/client");
  redirect(`${returnTo}${returnTo === "/admin/kyc" ? "?ok=" : "?ok=kyc"}`);
}