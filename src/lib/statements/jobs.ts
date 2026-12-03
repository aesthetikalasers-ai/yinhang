import { Prisma } from "@prisma/client";
import { recordAudit } from "@/lib/audit/store";
import { prisma } from "@/lib/db";
import { deleteDocument, saveDocument } from "@/lib/documents/storage";
import { statementCopyFor } from "@/lib/i18n/statement-copy";
import { sendClientEvent } from "@/lib/notification/events";
import { renderStatementPdf } from "./pdf";
import { buildStatementData, saveStatementRecord } from "./store";

/**
 * Scheduled statement work.
 *
 * `runMonthlyStatements` generates one PDF per client that had postings in the
 * month, from ledger postings only. Regeneration is idempotent: a row already
 * present for the period is left untouched. `cleanupStatements` then removes
 * statements outside the retention window, file first, row second.
 */

const LANGUAGE_TO_LOCALE: Record<string, string> = {
  English: "en",
  "English (UK)": "en",
  "中文（简体）": "zh",
  "日本語": "ja",
  "Español": "es"
};

export type StatementRunResult = {
  month: string;
  periodStart: string;
  periodEnd: string;
  generated: number;
  skipped: number;
  failed: number;
  errors: Array<{ clientId: string; error: string }>;
};

/** Previous closed month in UTC, or the month passed as `YYYY-MM`. */
export function monthWindow(
  month?: string,
  now: Date = new Date()
): { month: string; start: Date; end: Date } {
  if (month) {
    if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("INVALID_PERIOD");
    const [year, monthNumber] = month.split("-").map(Number);
    if (monthNumber < 1 || monthNumber > 12) throw new Error("INVALID_PERIOD");
    const start = new Date(Date.UTC(year, monthNumber - 1, 1));
    const end = new Date(Date.UTC(year, monthNumber, 1));
    if (end.getTime() > now.getTime()) throw new Error("INVALID_PERIOD");
    return { month, start, end };
  }

  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const label = `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, "0")}`;
  return { month: label, start, end };
}

export async function runMonthlyStatements(
  month?: string,
  now: Date = new Date(),
  options: { clientIds?: string[] } = {}
): Promise<StatementRunResult> {
  const { month: label, start, end } = monthWindow(month, now);

  const ownerFilter = options.clientIds
    ? Prisma.sql`AND a."ownerId" = ANY(${options.clientIds}::uuid[])`
    : Prisma.empty;

  const [owners, existing] = await Promise.all([
    prisma.$queryRaw<Array<{ id: string }>>`
      SELECT DISTINCT a."ownerId" AS id
        FROM "app_postings" p
        JOIN "app_bank_accounts" a ON a."id" = p."accountId"
        JOIN "app_ledger_entries" e ON e."id" = p."entryId"
       WHERE e."occurredAt" >= ${start} AND e."occurredAt" < ${end} ${ownerFilter}`,
    prisma.appStatement.findMany({
      where: {
        periodStart: start,
        periodEnd: end,
        ...(options.clientIds ? { clientId: { in: options.clientIds } } : {})
      },
      select: { clientId: true }
    })
  ]);

  const already = new Set(existing.map((row) => row.clientId));
  const result: StatementRunResult = {
    month: label,
    periodStart: start.toISOString().slice(0, 10),
    periodEnd: new Date(end.getTime() - 1).toISOString().slice(0, 10),
    generated: 0,
    skipped: 0,
    failed: 0,
    errors: []
  };

  for (const owner of owners) {
    if (already.has(owner.id)) {
      result.skipped += 1;
      continue;
    }

    try {
      const client = await prisma.appAccount.findUnique({
        where: { id: owner.id },
        select: { preferredLanguage: true }
      });
      if (!client) {
        result.skipped += 1;
        continue;
      }

      const data = await buildStatementData(owner.id, start, end);
      if (data.entryCount === 0) {
        result.skipped += 1;
        continue;
      }

      const locale = LANGUAGE_TO_LOCALE[client.preferredLanguage] ?? "en";
      const pdf = await renderStatementPdf(data, statementCopyFor(locale));
      const saved = await saveDocument({
        clientId: owner.id,
        name: `statement-${label}.pdf`,
        type: "application/pdf",
        bytes: pdf
      });

      await saveStatementRecord({
        clientId: owner.id,
        periodStart: start,
        periodEnd: end,
        storagePath: saved.storagePath,
        entryCount: data.entryCount
      });

      await recordAudit({
        actorId: "system",
        actorEmail: "system",
        actorName: "statement-run",
        action: "statement.generate",
        targetType: "statement",
        targetId: label,
        targetLabel: owner.id,
        detail: `period ${data.periodStart} – ${data.periodEnd} · ${data.entryCount} entries`
      }).catch(() => undefined);

      await sendClientEvent(owner.id, "statement.ready", { period: label });
      result.generated += 1;
    } catch (error) {
      result.failed += 1;
      result.errors.push({
        clientId: owner.id,
        error: error instanceof Error ? error.message.slice(0, 200) : "unknown"
      });
      console.error("[statements] monthly generation failed", owner.id, error);
    }
  }

  return result;
}

export type CleanupResult = { deleted: number; fileFailures: number };

/** Delete statements whose period ended before the retention window. */
export async function cleanupStatements(
  retentionMonths = 24,
  now: Date = new Date(),
  options: { clientIds?: string[] } = {}
): Promise<CleanupResult> {
  const months = Number.isFinite(retentionMonths) && retentionMonths > 0 ? retentionMonths : 24;
  const cutoff = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1));

  const rows = await prisma.appStatement.findMany({
    where: {
      periodEnd: { lt: cutoff },
      ...(options.clientIds ? { clientId: { in: options.clientIds } } : {})
    },
    select: { id: true, storagePath: true }
  });

  const result: CleanupResult = { deleted: 0, fileFailures: 0 };
  for (const row of rows) {
    try {
      await deleteDocument(row.storagePath);
    } catch (error) {
      result.fileFailures += 1;
      console.error("[statements] file cleanup failed", row.id, error);
    }
    await prisma.appStatement.delete({ where: { id: row.id } }).catch(() => undefined);
    result.deleted += 1;
  }
  return result;
}
