import { recordAudit } from "@/lib/audit/store";
import { isDatabaseConfigured } from "@/lib/db";
import { appUrl, sendMail } from "@/lib/email/mailer";
import { rejectTransferRequest } from "@/lib/transfers/store";
import { reminderThresholdMs, staleClaimMs } from "./approval-policy";
import {
  claimReminder,
  listApprovalsToRemind,
  listExpiredApprovals,
  listStaleClaims,
  markApprovalExpired,
  releaseApproval
} from "./approvals";
import { environmentOperator, listOperators } from "./store";

/**
 * Opportunistic maintenance for the approval queue.
 *
 * Runs when an operator opens the console:
 *  - a PROCESSING claim older than 30 minutes is released (crashed execution);
 *  - an open approval past its TTL expires; a transfer approval releases the
 *    client's hold before the row is closed;
 *  - one reminder email is sent to the other operators after the reminder delay.
 *
 * A cron job can call the same function through a route if the console is quiet.
 */
export async function runApprovalMaintenance(): Promise<void> {
  if (!isDatabaseConfigured()) return;

  const now = new Date();

  const stale = await listStaleClaims(new Date(now.getTime() - staleClaimMs())).catch(() => []);
  for (const approval of stale) {
    await releaseApproval(approval.id).catch(() => undefined);
  }

  const expired = await listExpiredApprovals(now).catch(() => []);
  for (const approval of expired) {
    if (approval.type === "TRANSFER") {
      const requestId = String(approval.payload.requestId ?? approval.targetId);
      await rejectTransferRequest(requestId, "system@approval-expiry", "approval expired").catch(
        () => undefined
      );
    }

    const marked = await markApprovalExpired(approval.id, "expired without a second approval");
    if (marked) {
      await recordAudit({
        actorId: "system",
        actorEmail: "system",
        actorName: "approval-expiry",
        action: "approval.expire",
        targetType: "approval",
        targetId: approval.id,
        targetLabel: approval.type,
        detail: `expired at ${now.toISOString()}`
      }).catch(() => undefined);
    }
  }

  const due = await listApprovalsToRemind(
    new Date(now.getTime() - reminderThresholdMs()),
    now
  ).catch(() => []);
  if (due.length === 0) return;

  const operators = [...(await listOperators().catch(() => [])), environmentOperator()].filter(
    (operator): operator is NonNullable<typeof operator> => Boolean(operator)
  );
  const emails = [...new Set(operators.map((operator) => operator.email))];

  for (const approval of due) {
    // Claim first: only one renderer or cron run sends this reminder.
    if (!(await claimReminder(approval.id).catch(() => false))) continue;

    const requester = operators.find((operator) => operator.id === approval.requestedById);
    const recipients = emails.filter((email) => email !== requester?.email);
    const amount = approval.amount !== null ? `${approval.amount.toFixed(2)} ${approval.currency ?? ""}` : "—";

    for (const email of recipients) {
      await sendMail({
        to: email,
        subject: `[Private Bank] 待复核：${approval.type} ${amount}`,
        text:
          `${approval.requestedByName} 提交的复核仍在等待第二名运营确认。\n\n` +
          `金额：${amount}\n提交时间：${approval.requestedAt}\n到期时间：${approval.expiresAt}\n\n` +
          `${appUrl()}/admin/approvals`
      }).catch((error: unknown) => {
        console.error(
          "[approvals] reminder failed:",
          error instanceof Error ? error.message : error
        );
      });
    }
  }
}