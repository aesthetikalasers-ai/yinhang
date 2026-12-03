/**
 * Dual-approval policy.
 *
 * Transfers above the threshold need a second, different operator. Balance
 * adjustments (the console's credit/debit, i.e. 上分/下分) are single-operator
 * by design and never enter the queue.
 */

import { toBase, type Currency } from "@/lib/client-data";
import { decimalToMinor } from "@/lib/money";

export type ApprovalAction = "TRANSFER" | "BALANCE_ADJUSTMENT";

/**
 * Whether an action needs a second operator.
 *
 * Balance adjustments are back-office bookkeeping; one member of staff may post
 * them alone. `DUAL_APPROVAL_ADJUSTMENTS=1` restores the old dual-approval rule
 * for an adjustment if a deployment ever wants it back.
 */
export function requiresAdjustmentApproval(): boolean {
  const raw = process.env.DUAL_APPROVAL_ADJUSTMENTS;
  return raw === "1" || raw === "true";
}

export function approvalThreshold(): number {
  const raw = process.env.DUAL_APPROVAL_THRESHOLD;
  const value = raw === undefined || raw.trim() === "" ? 10000 : Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : 10000;
}

export function requiresDualApproval(
  amount: number,
  currency: string,
  action: ApprovalAction = "TRANSFER"
): boolean {
  // One operator is enough for a manual credit/debit unless it is opted back in.
  if (action === "BALANCE_ADJUSTMENT" && !requiresAdjustmentApproval()) return false;

  const threshold = approvalThreshold();
  if (threshold === 0) return false;
  const base = Math.abs(toBase(Math.abs(amount), currency as Currency));
  // Compare integer cents so an amount sitting exactly on the threshold is not
  // pushed either side by binary floating point.
  return decimalToMinor(base) >= decimalToMinor(threshold);
}

/** How long an open approval stays usable (default 24h). */
export function approvalTtlMs(): number {
  const raw = process.env.DUAL_APPROVAL_TTL_HOURS;
  const hours = raw === undefined || raw.trim() === "" ? 24 : Number(raw);
  return (Number.isFinite(hours) && hours > 0 ? hours : 24) * 60 * 60 * 1000;
}

/** Send one reminder after this long (default 12h). */
export function reminderThresholdMs(): number {
  const raw = process.env.DUAL_APPROVAL_REMIND_HOURS;
  const hours = raw === undefined || raw.trim() === "" ? 12 : Number(raw);
  return (Number.isFinite(hours) && hours > 0 ? hours : 12) * 60 * 60 * 1000;
}

/** A stuck PROCESSING claim is released after this long (crash recovery). */
export function staleClaimMs(): number {
  return 30 * 60 * 1000;
}

/** Operator alert when a client submits a transfer at or above this amount. */
export function largeTransferAlertThreshold(): number {
  const raw = process.env.LARGE_TRANSFER_ALERT;
  const value = raw === undefined || raw.trim() === "" ? 50000 : Number(raw);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/** The second operator must be a different person from the requester. */
export function canDecideApproval(requesterId: string, operatorId: string): boolean {
  return requesterId !== operatorId;
}
