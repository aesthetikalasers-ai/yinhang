"use server";

/**
 * Beneficiary maintenance.
 *
 * Both actions re-read the session; the cooling period and duplicate checks live
 * in the store so a direct call cannot bypass them.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordAudit } from "@/lib/audit/store";
import { getSessionUser } from "@/lib/auth/user";
import { formatDate } from "@/lib/format";
import { sendClientEvent } from "@/lib/notification/events";
import { addBeneficiary, getBeneficiary, removeBeneficiary } from "./store";

export type BeneficiaryState = { error?: string; success?: "added" } | null;

export async function addBeneficiaryAction(
  _previous: BeneficiaryState,
  formData: FormData
): Promise<BeneficiaryState> {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const name = String(formData.get("name") ?? "").trim();
  const clientNumber = String(formData.get("clientNumber") ?? "").trim();
  const bankName = String(formData.get("bankName") ?? "").trim();
  const reference = String(formData.get("reference") ?? "").trim();

  if (!name || !clientNumber) return { error: "REQUIRED" };

  try {
    const beneficiary = await addBeneficiary({
      clientId: user.id,
      name,
      clientNumber,
      bankName,
      reference
    });

    await recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorName: user.displayName,
      action: "beneficiary.add",
      targetType: "beneficiary",
      targetId: beneficiary.id,
      targetLabel: `${beneficiary.name} · ${beneficiary.clientNumber}`,
      detail: `cooling until ${beneficiary.coolingUntil}`
    }).catch(() => undefined);

    await sendClientEvent(user.id, "beneficiary.added", {
      beneficiary: `${beneficiary.name} · ${beneficiary.clientNumber}`,
      date: formatDate(beneficiary.coolingUntil, "en")
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const known = [
      "RECIPIENT_NOT_FOUND",
      "SAME_ACCOUNT",
      "BENEFICIARY_DUPLICATE",
      "BENEFICIARY_REQUIRES_DATABASE"
    ];
    return { error: known.includes(code) ? code : "GENERIC" };
  }

  revalidatePath("/client/beneficiaries");
  revalidatePath("/client/accounts");
  return { success: "added" };
}

export async function removeBeneficiaryAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const id = String(formData.get("beneficiaryId") ?? "").trim();
  if (!id) return;

  // Read the record first: the removal email needs a name, and after the delete
  // there is nothing left to describe.
  const beneficiary = await getBeneficiary(user.id, id);
  const removed = await removeBeneficiary(user.id, id);
  if (removed) {
    await recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorName: user.displayName,
      action: "beneficiary.remove",
      targetType: "beneficiary",
      targetId: id,
      targetLabel: beneficiary ? `${beneficiary.name} · ${beneficiary.clientNumber}` : id,
      detail: "removed by client"
    }).catch(() => undefined);

    await sendClientEvent(user.id, "beneficiary.removed", {
      beneficiary: beneficiary ? `${beneficiary.name} · ${beneficiary.clientNumber}` : id
    });
  }

  revalidatePath("/client/beneficiaries");
  revalidatePath("/client/accounts");
}