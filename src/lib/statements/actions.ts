"use server";

/**
 * Statement generation.
 *
 * Only closed months are allowed; the data is derived from ledger postings, so
 * a statement can never be assembled from a stale account balance. The PDF is
 * stored privately and the archive row makes regeneration idempotent per month.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordAudit } from "@/lib/audit/store";
import { getSessionUser } from "@/lib/auth/user";
import { isDatabaseConfigured } from "@/lib/db";
import { saveDocument } from "@/lib/documents/storage";
import { getI18n } from "@/lib/i18n";
import { statementCopyFor } from "@/lib/i18n/statement-copy";
import { renderStatementPdf } from "./pdf";
import { buildStatementData, saveStatementRecord } from "./store";

export type StatementState = { error?: string; success?: "generated" } | null;

export async function generateStatementAction(
  _previous: StatementState,
  formData: FormData
): Promise<StatementState> {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const { locale } = await getI18n();
  const copy = statementCopyFor(locale);

  if (!isDatabaseConfigured()) return { error: "REQUIRES_DATABASE" };

  const month = String(formData.get("month") ?? "").trim();
  if (!/^\d{4}-\d{2}$/.test(month)) return { error: "INVALID_PERIOD" };

  const [year, monthNumber] = month.split("-").map(Number);
  if (monthNumber < 1 || monthNumber > 12) return { error: "INVALID_PERIOD" };

  const start = new Date(Date.UTC(year, monthNumber - 1, 1));
  const end = new Date(Date.UTC(year, monthNumber, 1));
  if (end.getTime() > Date.now()) return { error: "INVALID_PERIOD" };

  try {
    const data = await buildStatementData(user.id, start, end);
    const pdf = await renderStatementPdf(data, copy);
    const saved = await saveDocument({
      clientId: user.id,
      name: `statement-${month}.pdf`,
      type: "application/pdf",
      bytes: pdf
    });

    await saveStatementRecord({
      clientId: user.id,
      periodStart: start,
      periodEnd: end,
      storagePath: saved.storagePath,
      entryCount: data.entryCount
    });

    await recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorName: user.displayName,
      action: "statement.generate",
      targetType: "statement",
      targetId: month,
      targetLabel: user.clientNumber,
      detail: `period ${data.periodStart} – ${data.periodEnd} · ${data.entryCount} entries`
    }).catch(() => undefined);
  } catch (error) {
    console.error("[statements] generation failed", error);
    return { error: "GENERIC" };
  }

  revalidatePath("/client/statements");
  return { success: "generated" };
}