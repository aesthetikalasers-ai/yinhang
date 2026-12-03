import type { Prisma } from "@prisma/client";
import { isDatabaseConfigured, prisma } from "@/lib/db";
import { approvalTtlMs } from "./approval-policy";

/** Dual-approval queue. Database-backed; without one the queue is unavailable. */

export type ApprovalType = "TRANSFER" | "BALANCE_ADJUSTMENT";
export type ApprovalStatus = "PENDING" | "PROCESSING" | "APPROVED" | "REJECTED" | "EXPIRED";

export type OperatorApproval = {
  id: string;
  type: ApprovalType;
  targetId: string;
  payload: Record<string, unknown>;
  amount: number | null;
  currency: string | null;
  requestedById: string;
  requestedByName: string;
  requestedAt: string;
  status: ApprovalStatus;
  decidedById: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionReason: string | null;
  expiresAt: string;
  remindedAt: string | null;
};

function requireDatabase(): void {
  if (!isDatabaseConfigured()) throw new Error("APPROVALS_REQUIRE_DATABASE");
}

function toApproval(row: {
  id: string;
  type: string;
  targetId: string;
  payload: unknown;
  amount: unknown;
  currency: string | null;
  requestedById: string;
  requestedByName: string;
  requestedAt: Date;
  status: string;
  decidedById: string | null;
  decidedByName: string | null;
  decidedAt: Date | null;
  decisionReason: string | null;
  expiresAt: Date;
  remindedAt: Date | null;
}): OperatorApproval {
  return {
    id: row.id,
    type: row.type as ApprovalType,
    targetId: row.targetId,
    payload: (row.payload ?? {}) as Record<string, unknown>,
    amount: row.amount === null || row.amount === undefined ? null : Number(row.amount),
    currency: row.currency,
    requestedById: row.requestedById,
    requestedByName: row.requestedByName,
    requestedAt: row.requestedAt.toISOString(),
    status: row.status as ApprovalStatus,
    decidedById: row.decidedById,
    decidedByName: row.decidedByName,
    decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
    decisionReason: row.decisionReason,
    expiresAt: row.expiresAt.toISOString(),
    remindedAt: row.remindedAt ? row.remindedAt.toISOString() : null
  };
}

export async function findOpenApproval(
  type: ApprovalType,
  targetId: string
): Promise<OperatorApproval | null> {
  if (!isDatabaseConfigured()) return null;
  const row = await prisma.appOperatorApproval.findFirst({
    where: { type, targetId, status: { in: ["PENDING", "PROCESSING"] } }
  });
  return row ? toApproval(row) : null;
}

export async function createApproval(input: {
  type: ApprovalType;
  targetId: string;
  payload: Prisma.InputJsonValue;
  amount?: number | null;
  currency?: string | null;
  requestedById: string;
  requestedByName: string;
}): Promise<OperatorApproval> {
  requireDatabase();

  const open = await findOpenApproval(input.type, input.targetId);
  if (open) return open;

  try {
    const row = await prisma.appOperatorApproval.create({
      data: {
        type: input.type,
        targetId: input.targetId.slice(0, 128),
        payload: input.payload,
        amount: input.amount ?? null,
        currency: input.currency ?? null,
        requestedById: input.requestedById.slice(0, 128),
        requestedByName: input.requestedByName.slice(0, 160),
        expiresAt: new Date(Date.now() + approvalTtlMs())
      }
    });
    return toApproval(row);
  } catch {
    const fallback = await findOpenApproval(input.type, input.targetId);
    if (fallback) return fallback;
    throw new Error("APPROVAL_CREATE_FAILED");
  }
}

export async function getApproval(id: string): Promise<OperatorApproval | null> {
  if (!isDatabaseConfigured()) return null;
  const row = await prisma.appOperatorApproval.findUnique({ where: { id } });
  return row ? toApproval(row) : null;
}

export async function listPendingApprovals(): Promise<OperatorApproval[]> {
  if (!isDatabaseConfigured()) return [];
  const rows = await prisma.appOperatorApproval.findMany({
    where: { status: { in: ["PENDING", "PROCESSING"] } },
    orderBy: { requestedAt: "asc" }
  });
  return rows.map(toApproval);
}

/** Move PENDING -> PROCESSING for a different operator. */
export async function claimApproval(id: string, operatorId: string, operatorName: string): Promise<boolean> {
  requireDatabase();
  const result = await prisma.appOperatorApproval.updateMany({
    where: { id, status: "PENDING", requestedById: { not: operatorId }, expiresAt: { gt: new Date() } },
    data: {
      status: "PROCESSING",
      decidedById: operatorId.slice(0, 128),
      decidedByName: operatorName.slice(0, 160),
      decidedAt: new Date()
    }
  });
  return result.count === 1;
}

export async function finishApproval(
  id: string,
  status: "APPROVED" | "REJECTED",
  reason: string | null
): Promise<void> {
  requireDatabase();
  await prisma.appOperatorApproval.updateMany({
    where: { id, status: "PROCESSING" },
    data: {
      status,
      decidedAt: new Date(),
      decisionReason: reason ? reason.slice(0, 500) : null
    }
  });
}

/** A failed execution gives the approval back to the queue. */
export async function releaseApproval(id: string): Promise<void> {
  requireDatabase();
  await prisma.appOperatorApproval.updateMany({
    where: { id, status: "PROCESSING" },
    data: { status: "PENDING", decidedById: null, decidedByName: null }
  });
}

export async function rejectPendingApproval(
  id: string,
  operatorId: string,
  operatorName: string,
  reason: string
): Promise<boolean> {
  requireDatabase();
  const result = await prisma.appOperatorApproval.updateMany({
    where: { id, status: "PENDING" },
    data: {
      status: "REJECTED",
      decidedById: operatorId.slice(0, 128),
      decidedByName: operatorName.slice(0, 160),
      decidedAt: new Date(),
      decisionReason: reason.slice(0, 500) || null
    }
  });
  return result.count === 1;
}

/** Processed approvals, newest decision first. */
export async function listApprovalHistory(limit = 50): Promise<OperatorApproval[]> {
  if (!isDatabaseConfigured()) return [];
  const rows = await prisma.appOperatorApproval.findMany({
    where: { status: { in: ["APPROVED", "REJECTED", "EXPIRED"] } },
    orderBy: { decidedAt: "desc" },
    take: limit
  });
  return rows.map(toApproval);
}

export async function listExpiredApprovals(now = new Date()): Promise<OperatorApproval[]> {
  if (!isDatabaseConfigured()) return [];
  const rows = await prisma.appOperatorApproval.findMany({
    where: { status: "PENDING", expiresAt: { lte: now } }
  });
  return rows.map(toApproval);
}

export async function listStaleClaims(before: Date): Promise<OperatorApproval[]> {
  if (!isDatabaseConfigured()) return [];
  const rows = await prisma.appOperatorApproval.findMany({
    where: { status: "PROCESSING", decidedAt: { lt: before } }
  });
  return rows.map(toApproval);
}

export async function markApprovalExpired(id: string, reason: string): Promise<boolean> {
  requireDatabase();
  const result = await prisma.appOperatorApproval.updateMany({
    where: { id, status: "PENDING" },
    data: {
      status: "EXPIRED",
      decidedById: "system",
      decidedByName: "system",
      decidedAt: new Date(),
      decisionReason: reason.slice(0, 500)
    }
  });
  return result.count === 1;
}

export async function listApprovalsToRemind(
  requestedBefore: Date,
  now = new Date()
): Promise<OperatorApproval[]> {
  if (!isDatabaseConfigured()) return [];
  const rows = await prisma.appOperatorApproval.findMany({
    where: {
      status: "PENDING",
      requestedAt: { lt: requestedBefore },
      expiresAt: { gt: now },
      remindedAt: null
    }
  });
  return rows.map(toApproval);
}

/**
 * Claim the single reminder for one approval.
 *
 * The conditional write is the lock: two console renders (or a cron run and a
 * render) can both list the approval, but only one of them sends the email.
 */
export async function claimReminder(id: string): Promise<boolean> {
  if (!isDatabaseConfigured()) return false;
  const result = await prisma.appOperatorApproval.updateMany({
    where: { id, status: "PENDING", remindedAt: null },
    data: { remindedAt: new Date() }
  });
  return result.count === 1;
}
