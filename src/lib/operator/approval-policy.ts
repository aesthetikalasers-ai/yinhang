/**
 * Approval policy.
 *
 * Default is **single-operator**: one member of staff can complete a transfer
 * approval or a balance adjustment on their own. This suits a deployment that
 * only has one operator seat, where a second approver can never exist.
 *
 * Maker-checker is opt-in. Set `DUAL_APPROVAL_THRESHOLD` to a non-zero amount
 * and the actions at or above it are routed through the approval queue again;
 * `DUAL_APPROVAL_ADJUSTMENTS=1` extends that rule to balance adjustments.
 */

import { toBase, type Currency } from "@/lib/client-data";
import { decimalToMinor } from "@/lib/money";

export type ApprovalAction = "TRANSFER" | "BALANCE_ADJUSTMENT";

/** Off by default: a single operator is enough unless configured otherwise. */
export function dualApprovalEnabled(): boolean {
  const raw = process.env.DUAL_APPROVAL_THRESHOLD;
  if (raw === undefined || raw.trim() === "") return false;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0;
}

/** Threshold in base currency, used only when dual approval is enabled. */
export function approvalThreshold(): number {
  const raw = process.env.DUAL_APPROVAL_THRESHOLD;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Whether a balance adjustment goes through the queue. Balance adjustments are
 * single-operator by default even when dual approval is enabled for transfers;
 * `DUAL_APPROVAL_ADJUSTMENTS=1` opts them in.
 */
export function requiresAdjustmentApproval(): boolean {
  const raw = process.env.DUAL_APPROVAL_ADJUSTMENTS;
  return raw === "1" || raw === "true";
}

export function requiresDualApproval(
  amount: number,
  currency: string,
  action: ApprovalAction = "TRANSFER"
): boolean {
  if (!dualApprovalEnabled()) return false;
  if (action === "BALANCE_ADJUSTMENT" && !requiresAdjustmentApproval()) return false;

  const threshold = approvalThreshold();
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
