/**
 * Who may see which support conversation.
 *
 * The operator console is shared by two kinds of account:
 *
 * - a support lead (supervisor) who can see every client's thread;
 * - a support agent who only sees the clients assigned to them.
 *
 * The lead is chosen explicitly, in this order:
 *   1. `SUPPORT_OVERSIGHT_EMAILS` — comma-separated operator emails;
 *   2. `ADMIN_EMAIL` — the deployment operator;
 *   3. the oldest operator account, so a single-account deployment keeps
 *      working without extra configuration.
 *
 * This is enforced on the server (page + every support API route), not only by
 * hiding threads in the UI.
 */

import { normalizeEmail, type StoredUser } from "@/lib/auth/store";
import type { CurrentOperator } from "@/lib/operator/current";
import { listOperators } from "@/lib/operator/store";

/** Emails explicitly granted the all-client view, from the environment. */
export function configuredOversightEmails(): string[] {
  return (process.env.SUPPORT_OVERSIGHT_EMAILS ?? "")
    .split(",")
    .map((email) => normalizeEmail(email))
    .filter(Boolean);
}

/** True when the operator is a support lead and may see every client. */
export async function isSupportOversight(
  operator: Pick<CurrentOperator, "id" | "email">
): Promise<boolean> {
  const email = normalizeEmail(operator.email);
  const configured = configuredOversightEmails();
  if (configured.length > 0) return configured.includes(email);

  const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL ?? "");
  if (adminEmail) return email === adminEmail;

  // A deployment without an environment operator still needs someone who can
  // see the whole desk; the first account created is that lead.
  const operators = await listOperators().catch(() => []);
  return operators[0]?.id === operator.id;
}

/** The agent name a client must carry to be visible to this operator. */
export function supportAgentNameFor(operator: Pick<CurrentOperator, "displayName">): string {
  return operator.displayName.trim();
}

/**
 * Whether a client's thread may be opened by this operator.
 *
 * A client with no agent yet belongs to the assignment queue and is visible to
 * the lead only; an ordinary agent must not read a thread simply because it is
 * unassigned.
 */
export function isClientVisibleToOperator(
  client: Pick<StoredUser, "supportAgent">,
  operator: Pick<CurrentOperator, "displayName">,
  oversight: boolean
): boolean {
  if (oversight) return true;
  return (client.supportAgent?.trim() ?? "") === supportAgentNameFor(operator);
}
