"use server";

/**
 * Second-operator confirmation for high-value actions.
 *
 * The claim (PENDING -> PROCESSING) is the lock: only one operator can execute.
 * A failed execution releases the claim back to the queue; a successful one is
 * final. Balance adjustments carry a deterministic idempotency key, so a retry
 * after a partial failure cannot credit twice.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordAudit } from "@/lib/audit/store";
import { adjustBalance } from "@/lib/ledger/store";
import { approveTransferRequest, rejectTransferRequest } from "@/lib/transfers/store";
import { getOperator } from "./current";
import {
  claimApproval,
  finishApproval,
  getApproval,
  releaseApproval,
  rejectPendingApproval
} from "./approvals";

function errorCode(error: unknown): string {
  return error instanceof Error ? error.message : "";
}

export async function confirmApproval(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const id = String(formData.get("approvalId") ?? "").trim();
  const approval = id ? await getApproval(id) : null;
  if (!approval || approval.status !== "PENDING") redirect("/admin/approvals?error=state");
  if (approval.requestedById === operator.id) redirect("/admin/approvals?error=self");

  const claimed = await claimApproval(approval.id, operator.id, operator.displayName);
  if (!claimed) redirect("/admin/approvals?error=claim");

  try {
    if (approval.type === "TRANSFER") {
      const requestId = String(approval.payload.requestId ?? approval.targetId);
      const decision = await approveTransferRequest(requestId, operator.email);
      if (!decision.ok) throw new Error(decision.error);
    } else {
      const payload = approval.payload as {
        userId?: string;
        accountId?: string;
        amount?: number;
        reference?: string;
      };
      if (!payload.userId || !payload.accountId || !payload.amount) {
        throw new Error("INVALID_PAYLOAD");
      }
      await adjustBalance(
        payload.userId,
        payload.accountId,
        Number(payload.amount),
        String(payload.reference ?? ""),
        `approval:${approval.id}`
      );
    }
  } catch (error) {
    const code = errorCode(error);
    // A duplicate posting means a previous attempt already applied the move.
    if ((error as { code?: string }).code !== "P2002") {
      await releaseApproval(approval.id).catch(() => undefined);
      const key = code === "STATE" ? "state" : code === "FUNDS" ? "funds" : "execute";
      redirect(`/admin/approvals?error=${key}`);
    }
  }

  await finishApproval(approval.id, "APPROVED", null);
  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "approval.confirm",
    targetType: "approval",
    targetId: approval.id,
    targetLabel: approval.type,
    detail: `second approver · ${approval.amount ?? ""} ${approval.currency ?? ""}`.trim()
  }).catch(() => undefined);

  revalidatePath("/admin");
  revalidatePath("/admin/approvals");
  revalidatePath("/admin/transfers");
  revalidatePath("/client");
  revalidatePath("/client/accounts");
  revalidatePath("/client/transactions");
  redirect("/admin/approvals?ok=confirmed");
}

export async function rejectApproval(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const id = String(formData.get("approvalId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  if (!reason) redirect("/admin/approvals?error=reason");

  const approval = id ? await getApproval(id) : null;
  if (!approval || approval.status !== "PENDING") redirect("/admin/approvals?error=state");

  if (approval.type === "TRANSFER") {
    const requestId = String(approval.payload.requestId ?? approval.targetId);
    const decision = await rejectTransferRequest(requestId, operator.email, reason);
    if (!decision.ok) redirect("/admin/approvals?error=release");
  }

  const rejected = await rejectPendingApproval(
    approval.id,
    operator.id,
    operator.displayName,
    reason
  );
  if (!rejected) redirect("/admin/approvals?error=state");

  await recordAudit({
    actorId: operator.id,
    actorEmail: operator.email,
    actorName: operator.displayName,
    action: "approval.reject",
    targetType: "approval",
    targetId: approval.id,
    targetLabel: approval.type,
    detail: reason.slice(0, 300)
  }).catch(() => undefined);

  revalidatePath("/admin");
  revalidatePath("/admin/approvals");
  revalidatePath("/admin/transfers");
  revalidatePath("/client");
  revalidatePath("/client/accounts");
  revalidatePath("/client/transactions");
  redirect("/admin/approvals?ok=rejected");
}