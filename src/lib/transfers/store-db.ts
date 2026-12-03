import type { AppTransferRequest } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { TransferRequest, TransferStatus } from "./store";

/**
 * PostgreSQL implementation of the transfer approval queue.
 *
 * Every write is expressed in terms of a transaction client so the caller can
 * put a hold, the request row and a settlement in the same commit. The read
 * helpers fall back to the shared client when called directly.
 */

/**
 * The extended client's transaction type. `Prisma.TransactionClient` is the
 * *unextended* type, and the retry extension in `db.ts` makes its delegates
 * structurally incompatible; deriving the type from `prisma` keeps caller and
 * callee on the same shape.
 */
type Db = Pick<typeof prisma, "appTransferRequest">;

export type RequestInput = Omit<
  TransferRequest,
  "id" | "status" | "requestedAt" | "decidedAt" | "decidedBy" | "decisionReason"
>;

function toRequest(row: AppTransferRequest): TransferRequest {
  return {
    id: row.id,
    clientId: row.clientId,
    clientName: row.clientName,
    clientNumber: row.clientNumber,
    fromAccountId: row.fromAccountId,
    fromAccountMasked: row.fromAccountMasked,
    currency: row.currency,
    toClientNumber: row.toClientNumber,
    toClientName: row.toClientName,
    toAccountMasked: row.toAccountMasked,
    amount: Number(row.amount),
    reference: row.reference,
    status: row.status as TransferStatus,
    requestedAt: row.requestedAt.toISOString(),
    decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
    decidedBy: row.decidedBy,
    decisionReason: row.decisionReason,
    holdTransactionId: row.holdTransactionId
  };
}

export async function dbInsertRequest(tx: Db, input: RequestInput): Promise<TransferRequest> {
  const row = await tx.appTransferRequest.create({
    data: {
      clientId: input.clientId,
      clientName: input.clientName.slice(0, 160),
      clientNumber: input.clientNumber,
      fromAccountId: input.fromAccountId,
      fromAccountMasked: input.fromAccountMasked,
      currency: input.currency,
      toClientNumber: input.toClientNumber,
      toClientName: input.toClientName.slice(0, 160),
      toAccountMasked: input.toAccountMasked,
      amount: input.amount,
      reference: (input.reference ?? "").slice(0, 200),
      holdTransactionId: input.holdTransactionId
    }
  });
  return toRequest(row);
}

export async function dbGetRequest(tx: Db, id: string): Promise<TransferRequest | null> {
  const row = await tx.appTransferRequest.findUnique({ where: { id } });
  return row ? toRequest(row) : null;
}

/** Move a request out of PENDING. Returns 1 only when this call won the race. */
export async function dbMarkDecision(
  tx: Db,
  id: string,
  status: Exclude<TransferStatus, "PENDING">,
  operator: string,
  reason: string | null
): Promise<number> {
  const result = await tx.appTransferRequest.updateMany({
    where: { id, status: "PENDING" },
    data: {
      status,
      decidedAt: new Date(),
      decidedBy: operator.slice(0, 160),
      decisionReason: reason ? reason.slice(0, 500) : null
    }
  });
  return result.count;
}

export async function dbListRequests(status?: TransferStatus): Promise<TransferRequest[]> {
  const rows = await prisma.appTransferRequest.findMany({
    where: status ? { status } : undefined,
    orderBy: { requestedAt: "desc" }
  });
  return rows.map(toRequest);
}

export async function dbListClientRequests(clientId: string): Promise<TransferRequest[]> {
  const rows = await prisma.appTransferRequest.findMany({
    where: { clientId },
    orderBy: { requestedAt: "desc" }
  });
  return rows.map(toRequest);
}

export async function dbGetRequestById(id: string): Promise<TransferRequest | null> {
  const row = await prisma.appTransferRequest.findUnique({ where: { id } });
  return row ? toRequest(row) : null;
}

/** Insert outside a caller-supplied transaction (file-style single-step write). */
export async function dbCreateRequest(input: RequestInput): Promise<TransferRequest> {
  return dbInsertRequest(prisma as unknown as Db, input);
}

/** Standalone decision update; used by the legacy single-step helpers. */
export async function dbDecideRequest(
  id: string,
  status: Exclude<TransferStatus, "PENDING">,
  operator: string,
  reason: string | null
): Promise<TransferRequest | null> {
  const count = await dbMarkDecision(prisma as unknown as Db, id, status, operator, reason);
  if (count !== 1) return null;
  return dbGetRequestById(id);
}
