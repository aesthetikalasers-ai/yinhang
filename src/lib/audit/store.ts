/**
 * Append-only audit trail.
 *
 * Kept intentionally small: who did what, to which record, and why. Financial
 * amounts are stored as strings so no precision is lost.
 *
 * When a database is configured every row is written to `app_audit_log`, whose
 * migration installs a trigger that rejects UPDATE and DELETE: history cannot be
 * rewritten by the application. Without a database the same shape is kept in the
 * JSON document store, so a local run still records the trail.
 */

import { randomUUID } from "node:crypto";
import { isDatabaseConfigured, prisma } from "@/lib/db";
import { readJson, writeJson } from "@/lib/storage/json-store";

export type AuditTargetType =
  | "client"
  | "account"
  | "transfer"
  | "support"
  | "auth"
  | "session"
  | "kyc"
  | "beneficiary"
  | "statement"
  | "approval";

export type AuditEntry = {
  id: string;
  actorId: string;
  actorEmail: string;
  actorName: string;
  action: string;
  targetType: AuditTargetType;
  targetId: string;
  targetLabel: string;
  detail: string;
  createdAt: string;
};

const SCOPE = "audit-log";
const MAX_ENTRIES = 5000;

/** Column widths in `app_audit_log`; truncating beats failing the whole action. */
function fit(input: Omit<AuditEntry, "id" | "createdAt">) {
  return {
    actorId: input.actorId.slice(0, 128),
    actorEmail: input.actorEmail.slice(0, 320),
    actorName: input.actorName.slice(0, 160),
    action: input.action.slice(0, 120),
    targetType: input.targetType,
    targetId: input.targetId.slice(0, 128),
    targetLabel: input.targetLabel.slice(0, 200),
    detail: input.detail.slice(0, 2000)
  };
}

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
  const entry = fit(input);

  if (isDatabaseConfigured()) {
    await prisma.appAuditLog.create({ data: entry });
    return;
  }

  await locked(async () => {
    const rows = await readAll();
    const record: AuditEntry = {
      ...entry,
      id: randomUUID(),
      createdAt: new Date().toISOString()
    };
    await writeJson(SCOPE, [record, ...rows].slice(0, MAX_ENTRIES));
  });
}

export async function listAudit(options?: {
  targetId?: string;
  limit?: number;
}): Promise<AuditEntry[]> {
  const limit = options?.limit ?? 50;

  if (isDatabaseConfigured()) {
    const rows = await prisma.appAuditLog.findMany({
      where: options?.targetId ? { targetId: options.targetId } : undefined,
      orderBy: { createdAt: "desc" },
      take: limit
    });
    return rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      actorEmail: row.actorEmail,
      actorName: row.actorName,
      action: row.action,
      targetType: row.targetType as AuditTargetType,
      targetId: row.targetId,
      targetLabel: row.targetLabel,
      detail: row.detail,
      createdAt: row.createdAt.toISOString()
    }));
  }

  const rows = await readAll();
  const filtered = options?.targetId
    ? rows.filter((row) => row.targetId === options.targetId)
    : rows;
  return filtered.slice(0, limit);
}
