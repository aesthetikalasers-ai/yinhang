/**
 * Append-only operator audit trail.
 *
 * Kept intentionally small: who did what, to which record, and why. Financial
 * amounts are stored as strings so no precision is lost in JSON.
 */

import { randomUUID } from "node:crypto";
import { readJson, writeJson } from "@/lib/storage/json-store";

export type AuditEntry = {
  id: string;
  actorId: string;
  actorEmail: string;
  actorName: string;
  action: string;
  targetType: "client" | "account" | "transfer" | "support";
  targetId: string;
  targetLabel: string;
  detail: string;
  createdAt: string;
};

const SCOPE = "audit-log";
const MAX_ENTRIES = 5000;

let queue: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readAll(): Promise<AuditEntry[]> {
  const rows = await readJson<AuditEntry[]>(SCOPE, []);
  return Array.isArray(rows) ? rows : [];
}

export async function recordAudit(input: Omit<AuditEntry, "id" | "createdAt">): Promise<void> {
  return locked(async () => {
    const rows = await readAll();
    const entry: AuditEntry = {
      ...input,
      id: randomUUID(),
      createdAt: new Date().toISOString()
    };
    await writeJson(SCOPE, [entry, ...rows].slice(0, MAX_ENTRIES));
  });
}

export async function listAudit(options?: {
  targetId?: string;
  limit?: number;
}): Promise<AuditEntry[]> {
  const rows = await readAll();
  const filtered = options?.targetId
    ? rows.filter((row) => row.targetId === options.targetId)
    : rows;
  return filtered.slice(0, options?.limit ?? 50);
}
