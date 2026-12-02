/**
 * Transfer approval queue.
 *
 * A client request places a hold on the source account (available balance is
 * reduced while the balance is unchanged), then waits here. Approval settles the
 * hold and credits the recipient; rejection releases the hold.
 */

import { randomUUID } from "node:crypto";
import { readJson, writeJson } from "@/lib/storage/json-store";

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

export async function createTransferRequest(
  input: Omit<TransferRequest, "id" | "status" | "requestedAt" | "decidedAt" | "decidedBy" | "decisionReason">
): Promise<TransferRequest> {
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
  const rows = await readAll();
  return rows
    .filter((row) => (status ? row.status === status : true))
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
}

export async function listClientTransferRequests(clientId: string): Promise<TransferRequest[]> {
  const rows = await readAll();
  return rows
    .filter((row) => row.clientId === clientId)
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
}

export async function getTransferRequest(id: string): Promise<TransferRequest | null> {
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
  return decide(id, "APPROVED", operator, null);
}

export async function markTransferRejected(
  id: string,
  operator: string,
  reason: string
): Promise<TransferRequest | null> {
  return decide(id, "REJECTED", operator, reason.trim().slice(0, 500));
}
