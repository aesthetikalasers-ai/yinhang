/**
 * Client event emails.
 *
 * Best-effort by design: an event that has already been committed to the
 * database or the ledger must never be rolled back because the mail provider is
 * down. Every failure is logged and swallowed.
 */

import { findUserById } from "@/lib/auth/store";
import { appUrl, sendMail } from "@/lib/email/mailer";
import { eventCopyFor, type ClientEventKind } from "@/lib/i18n/event-copy";
import { interpolate } from "@/lib/i18n/interpolate";

const LANGUAGE_TO_LOCALE: Record<string, string> = {
  English: "en",
  "English (UK)": "en",
  "中文（简体）": "zh",
  "日本語": "ja",
  "Español": "es"
};

const PATH_BY_KIND: Record<ClientEventKind, string> = {
  "account.frozen": "/client",
  "account.unfrozen": "/client",
  "beneficiary.added": "/client/beneficiaries",
  "beneficiary.removed": "/client/beneficiaries",
  "transfer.settled": "/client/accounts",
  "transfer.rejected": "/client/accounts",
  "statement.ready": "/client/statements"
};

export type ClientEventVars = {
  amount?: string;
  reason?: string;
  date?: string;
  reference?: string;
  beneficiary?: string;
  period?: string;
};

export async function sendClientEvent(
  clientId: string,
  kind: ClientEventKind,
  vars: ClientEventVars = {}
): Promise<void> {
  try {
    const client = await findUserById(clientId);
    if (!client || !client.email) return;

    const locale = LANGUAGE_TO_LOCALE[client.preferredLanguage] ?? "en";
    const copy = eventCopyFor(locale, kind);
    const values: Record<string, string> = {
      name: client.displayName,
      link: `${appUrl()}${PATH_BY_KIND[kind]}`,
      amount: vars.amount ?? "—",
      reason: vars.reason || "—",
      date: vars.date ?? "—",
      reference: vars.reference || "—",
      beneficiary: vars.beneficiary ?? "—",
      period: vars.period ?? "—"
    };

    await sendMail({
      to: client.email,
      subject: interpolate(copy.subject, values),
      text: interpolate(copy.body, values)
    });
  } catch (error) {
    console.error(
      `[events] ${kind} email failed:`,
      error instanceof Error ? error.message : error
    );
  }
}

/** Best-effort alert to every operator seat (and the environment seat). */
export async function notifyOperators(subject: string, text: string): Promise<void> {
  try {
    const { environmentOperator, listOperators } = await import("@/lib/operator/store");
    const operators = [
      ...(await listOperators().catch(() => [])),
      environmentOperator()
    ].filter((operator): operator is NonNullable<typeof operator> => Boolean(operator));

    const emails = [...new Set(operators.map((operator) => operator.email))];
    await Promise.allSettled(emails.map((email) => sendMail({ to: email, subject, text })));
  } catch (error) {
    console.error(
      "[events] operator alert failed:",
      error instanceof Error ? error.message : error
    );
  }
}
