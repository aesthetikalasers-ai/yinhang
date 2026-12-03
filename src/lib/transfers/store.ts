/** The queue in one document. Used when no database is configured. */

import { randomUUID } from "node:crypto";
import { getLedger, holdTransfer, releaseTransfer, settleTransfer } from "@/lib/ledger/store";
import { readJson, writeJson } from "@/lib/storage/json-store";
import type { RequestInput } from "./store-db";

/**
 * Local copy of the backend switch.
 *
 * Deliberately does not import `@/lib/db`: that module instantiates the Prisma
 * client, and a file-only deployment should not load it at all. The database
 * modules are imported dynamically inside the branches that need them.
 */
function databaseEnabled(): boolean {
  const url = process.env.DATABASE_URL || process.env.DIRECT_URL || "";
  return /^postgres(ql)?:\/\//.test(url) && !url.includes("placeholder");
}

export type TransferStatus = "PENDING" | "APPROVED" | "REJECTED";

export type TransferRequest = {
  id: string;
  clientId: string;
  clientName: string;
  clientNumber: string;
  fromAccountId: string;
  fromAccountMasked: string;
  currency: string;
  toClientNumber: string;
  toClientName: string;
  toAccountMasked: string;
  amount: number;
  reference: string;
  status: TransferStatus;
  requestedAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  decisionReason: string | null;
  holdTransactionId: string | null;
};

const SCOPE = "transfer-requests";

let queue: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readAll(): Promise<TransferRequest[]> {
  const rows = await readJson<TransferRequest[]>(SCOPE, []);
  return Array.isArray(rows) ? rows : [];
}

async function writeAll(rows: TransferRequest[]): Promise<void> {
  await writeJson(SCOPE, rows);
}

export async function createTransferRequest(input: RequestInput): Promise<TransferRequest> {
  if (databaseEnabled()) {
    const { dbCreateRequest } = await import("./store-db");
    return dbCreateRequest(input);
  }
  return locked(async () => {
    const rows = await readAll();
    const request: TransferRequest = {
      ...input,
      id: randomUUID(),
      status: "PENDING",
      requestedAt: new Date().toISOString(),
      decidedAt: null,
      decidedBy: null,
      decisionReason: null
    };
    await writeAll([request, ...rows]);
    return request;
  });
}

export async function listTransferRequests(status?: TransferStatus): Promise<TransferRequest[]> {
  if (databaseEnabled()) {
    const { dbListRequests } = await import("./store-db");
    return dbListRequests(status);
  }
  const rows = await readAll();
  return rows
    .filter((row) => (status ? row.status === status : true))
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
}

export async function listClientTransferRequests(clientId: string): Promise<TransferRequest[]> {
  if (databaseEnabled()) {
    const { dbListClientRequests } = await import("./store-db");
    return dbListClientRequests(clientId);
  }
  const rows = await readAll();
  return rows
    .filter((row) => row.clientId === clientId)
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
}

export async function getTransferRequest(id: string): Promise<TransferRequest | null> {
  if (databaseEnabled()) {
    const { dbGetRequestById } = await import("./store-db");
    return dbGetRequestById(id);
  }
  const rows = await readAll();
  return rows.find((row) => row.id === id) ?? null;
}

async function decide(
  id: string,
  status: Exclude<TransferStatus, "PENDING">,
  operator: string,
  reason: string | null
): Promise<TransferRequest | null> {
  return locked(async () => {
    const rows = await readAll();
    const index = rows.findIndex((row) => row.id === id && row.status === "PENDING");
    if (index === -1) return null;
    const next: TransferRequest = {
      ...rows[index],
      status,
      decidedAt: new Date().toISOString(),
      decidedBy: operator,
      decisionReason: reason
    };
    rows[index] = next;
    await writeAll(rows);
    return next;
  });
}

export async function markTransferApproved(id: string, operator: string): Promise<TransferRequest | null> {
  if (databaseEnabled()) {
    const { dbDecideRequest } = await import("./store-db");
    return dbDecideRequest(id, "APPROVED", operator, null);
  }
  return decide(id, "APPROVED", operator, null);
}

export async function markTransferRejected(
  id: string,
  operator: string,
  reason: string
): Promise<TransferRequest | null> {
  if (databaseEnabled()) {
    const { dbDecideRequest } = await import("./store-db");
    return dbDecideRequest(id, "REJECTED", operator, reason.trim().slice(0, 500));
  }
  return decide(id, "REJECTED", operator, reason.trim().slice(0, 500));
}

export type TransferInstruction = {
  clientId: string;
  clientName: string;
  clientNumber: string;
  accountId: string;
  toClientNumber: string;
  amount: number;
  reference: string;
};

export type TransferDecision =
  | { ok: true; request: TransferRequest }
  | { ok: false; error: "STATE" | "HOLD" | "FUNDS" | "SETTLE" | "RELEASE" };

type HoldResult = Awaited<ReturnType<typeof holdTransfer>>;

/**
 * Place the hold and record the request.
 *
 * With a database both writes happen in one transaction, so there is no state
 * where money is held but no request exists. Without one the hold is released
 * again if the queue write fails.
 */
export async function requestTransfer(input: TransferInstruction): Promise<{
  request: TransferRequest;
  transaction: HoldResult["transaction"];
  recipient: HoldResult["recipient"];
}> {
  const instruction = {
    accountId: input.accountId,
    toClientNumber: input.toClientNumber,
    amount: input.amount,
    reference: input.reference
  };

  if (databaseEnabled()) {
    const { holdTransferWithRequest } = await import("@/lib/ledger/store-db");
    return holdTransferWithRequest(input.clientId, {
      ...instruction,
      clientName: input.clientName,
      clientNumber: input.clientNumber
    });
  }

  const hold = await holdTransfer(input.clientId, instruction);
  try {
    const request = await createTransferRequest({
      clientId: input.clientId,
      clientName: input.clientName,
      clientNumber: input.clientNumber,
      fromAccountId: input.accountId,
      fromAccountMasked: hold.transaction.account,
      currency: hold.transaction.currency,
      toClientNumber: hold.recipient.clientNumber,
      toClientName: hold.recipient.clientName,
      toAccountMasked: hold.recipient.maskedNumber,
      amount: input.amount,
      reference: input.reference,
      holdTransactionId: hold.transaction.id
    });
    return { request, transaction: hold.transaction, recipient: hold.recipient };
  } catch (error) {
    await releaseTransfer(input.clientId, hold.transaction.id).catch(() => undefined);
    throw error;
  }
}

export async function approveTransferRequest(
  requestId: string,
  operator: string
): Promise<TransferDecision> {
  if (databaseEnabled()) {
    try {
      const { settleTransferRequest } = await import("@/lib/ledger/store-db");
      const settled = await settleTransferRequest(requestId, operator);
      return { ok: true, request: settled.request };
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (code === "REQUEST_NOT_PENDING" || code === "TRANSFER_NOT_PENDING") {
        return { ok: false, error: "STATE" };
      }
      return { ok: false, error: code === "INSUFFICIENT_FUNDS" ? "FUNDS" : "SETTLE" };
    }
  }

  const request = await getTransferRequest(requestId);
  if (!request || request.status !== "PENDING") return { ok: false, error: "STATE" };
  if (!request.holdTransactionId) return { ok: false, error: "HOLD" };

  try {
    await settleTransfer(request.clientId, request.holdTransactionId, request.toClientNumber);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "TRANSFER_NOT_PENDING") {
      // A previous attempt may have moved the money and stopped before the
      // request record was written; if so, finish the record.
      const ledger = await getLedger(request.clientId);
      const alreadySettled = ledger.transactions.some(
        (tx) => tx.id === request.holdTransactionId && tx.status === "Settled"
      );
      if (!alreadySettled) return { ok: false, error: "STATE" };
    } else {
      return { ok: false, error: code === "INSUFFICIENT_FUNDS" ? "FUNDS" : "SETTLE" };
    }
  }

  const updated = await markTransferApproved(request.id, operator);
  return { ok: true, request: updated ?? request };
}

export async function rejectTransferRequest(
  requestId: string,
  operator: string,
  reason: string
): Promise<TransferDecision> {
  const trimmed = reason.trim().slice(0, 500);

  if (databaseEnabled()) {
    try {
      const { rejectTransferRequest: rejectTransferInTx } = await import("@/lib/ledger/store-db");
      const rejected = await rejectTransferInTx(requestId, operator, trimmed);
      return { ok: true, request: rejected.request };
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      return { ok: false, error: code === "REQUEST_NOT_PENDING" || code === "TRANSFER_NOT_PENDING" ? "STATE" : "RELEASE" };
    }
  }

  const request = await getTransferRequest(requestId);
  if (!request || request.status !== "PENDING") return { ok: false, error: "STATE" };
  if (!request.holdTransactionId) return { ok: false, error: "HOLD" };

  try {
    await releaseTransfer(request.clientId, request.holdTransactionId);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "TRANSFER_NOT_PENDING") {
      const ledger = await getLedger(request.clientId);
      const alreadyReleased = ledger.transactions.some(
        (tx) => tx.id === request.holdTransactionId && tx.status === "Cancelled"
      );
      if (!alreadyReleased) return { ok: false, error: "RELEASE" };
    } else {
      return { ok: false, error: "RELEASE" };
    }
  }

  const updated = await markTransferRejected(request.id, operator, trimmed);
  return { ok: true, request: updated ?? request };
}
