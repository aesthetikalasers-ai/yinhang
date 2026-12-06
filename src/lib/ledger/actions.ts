"use server";

/**
 * Client-initiated account services.
 *
 * Every action re-reads the session first, so a frozen account cannot open or
 * fund anything even if it still holds a valid cookie.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordAudit } from "@/lib/audit/store";
import { getSessionUser } from "@/lib/auth/user";
import { getClientControls } from "@/lib/client-controls/store";
import { getBeneficiary, touchBeneficiary } from "@/lib/beneficiaries/store";
import { getI18n, interpolate } from "@/lib/i18n";
import { bankingFor } from "@/lib/i18n/banking-copy";
import { appUrl } from "@/lib/email/mailer";
import { decimalToMinor, minorToAmount, normalizeAmount, parseAmountToMinor } from "@/lib/money";
import { notifyOperators } from "@/lib/notification/events";
import { largeTransferAlertThreshold } from "@/lib/operator/approval-policy";
import { requestTransfer } from "@/lib/transfers/store";
import { trade } from "./store";

export type LedgerState = { error?: string; success?: string } | null;

const MAX_AMOUNT = 25_000_000;

const MAX_AMOUNT_MINOR = 25_000_000 * 100;

/** Money input: at most two decimals, converted through integer cents. */
function parseMoneyAmount(raw: FormDataEntryValue | null): number | null {
  const minor = parseAmountToMinor(raw, { maxMinor: MAX_AMOUNT_MINOR });
  return minor === null ? null : minorToAmount(minor);
}

/** Quantities may be fractional; keep the historical two-decimal rounding. */
function parseQuantity(raw: FormDataEntryValue | null): number | null {
  const text = String(raw ?? "").trim().replace(/,/g, "");
  if (!text) return 0;
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) return null;
  return normalizeAmount(value);
}

function refreshViews() {
  revalidatePath("/client");
  revalidatePath("/client/accounts");
  revalidatePath("/client/holdings");
  revalidatePath("/client/portfolio");
  revalidatePath("/client/transactions");
  revalidatePath("/client/profile");
}

/** Move money to another client's account, addressed by their client number. */
export async function transferAction(_previous: LedgerState, formData: FormData): Promise<LedgerState> {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const { locale } = await getI18n();
  const copy = bankingFor(locale);
  if (user.status === "frozen") return { error: copy.ledger.errors.frozen };

  const controls = await getClientControls(user.id);
  if (controls.accountsFrozen) return { error: copy.ledger.errors.accountsRestricted };

  const accountId = String(formData.get("accountId") ?? "").trim();
  const beneficiaryId = String(formData.get("beneficiaryId") ?? "").trim();
  let toClientNumber = String(formData.get("toClientNumber") ?? "").trim();
  const amount = parseMoneyAmount(formData.get("amount"));
  const reference = String(formData.get("reference") ?? "");

  if (!accountId) return { error: copy.ledger.errors.account };

  if (beneficiaryId) {
    const beneficiary = await getBeneficiary(user.id, beneficiaryId);
    if (!beneficiary) return { error: copy.ledger.errors.recipientNotFound };
    if (beneficiary.state === "COOLING") return { error: copy.ledger.errors.beneficiaryCooling };
    if (beneficiary.state === "BLOCKED") return { error: copy.ledger.errors.beneficiaryBlocked };
    // The saved record is authoritative; the disabled input is not trusted.
    toClientNumber = beneficiary.clientNumber;
  }

  if (!toClientNumber) return { error: copy.ledger.errors.recipient };
  if (amount === null || amount <= 0) return { error: copy.ledger.errors.amount };
  if (amount > MAX_AMOUNT) return { error: copy.ledger.errors.amountMax };

  let holdTransactionId: string | null = null;

  try {
    // Hold + queue row commit together (database) or the hold is given back
    // when the queue write fails (file store).
    const result = await requestTransfer({
      clientId: user.id,
      clientName: user.displayName,
      clientNumber: user.clientNumber,
      accountId,
      toClientNumber,
      amount,
      reference
    });
    holdTransactionId = result.request.holdTransactionId ?? result.transaction.id;
    if (beneficiaryId) await touchBeneficiary(beneficiaryId).catch(() => undefined);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "RECIPIENT_NOT_FOUND") return { error: copy.ledger.errors.recipientNotFound };
    if (code === "SAME_ACCOUNT") return { error: copy.ledger.errors.sameAccount };
    if (code === "INSUFFICIENT_FUNDS") return { error: copy.ledger.errors.insufficient };
    if (code === "CURRENCY_MISMATCH") return { error: copy.ledger.errors.currency };
    if (code === "ACCOUNT_NOT_FOUND") return { error: copy.ledger.errors.account };
    return { error: copy.ledger.errors.generic };
  }

  // The transfer is already queued at this point, so an audit failure must not
  // turn a successful instruction into an error page (which invites a retry and
  // a duplicate).
  await recordAudit({
    actorId: user.id,
    actorEmail: user.email,
    actorName: user.displayName,
    action: "transfer.request",
    targetType: "transfer",
    targetId: holdTransactionId ?? user.id,
    targetLabel: `${user.clientNumber} → ${toClientNumber}`,
    detail: `${amount.toFixed(2)} · ${reference.trim() || "no reference"}`
  }).catch(() => undefined);

  const alertThreshold = largeTransferAlertThreshold();
  if (alertThreshold > 0 && decimalToMinor(amount) >= decimalToMinor(alertThreshold)) {
    // Best effort: the transfer is already queued, so a mail or URL problem must
    // not turn a successful instruction into an error page.
    try {
      await notifyOperators(
        `[Private Bank] 大额转账待审批 · ${amount.toFixed(2)}`,
        `${user.displayName}（${user.clientNumber}）提交了 ${amount.toFixed(2)} 的转账，收款人 ${toClientNumber}。\n` +
          `附言：${reference.trim() || "—"}\n\n${appUrl()}/admin/transfers`
      );
    } catch (error) {
      console.error("[transfers] operator alert failed", error);
    }
  }

  refreshViews();
  redirect("/client/accounts?ok=transfer");
}

export async function tradeAction(_previous: LedgerState, formData: FormData): Promise<LedgerState> {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const { locale } = await getI18n();
  const copy = bankingFor(locale);
  if (user.status === "frozen") return { error: copy.ledger.errors.frozen };

  const controls = await getClientControls(user.id);
  if (controls.tradingFrozen) return { error: copy.ledger.errors.tradingRestricted };

  const side = String(formData.get("side") ?? "");
  const accountId = String(formData.get("accountId") ?? "").trim();
  const symbol = String(formData.get("symbol") ?? "").trim();
  const quantity = parseQuantity(formData.get("quantity"));

  if (side !== "Buy" && side !== "Sell") return { error: copy.ledger.errors.generic };
  if (!accountId) return { error: copy.ledger.errors.account };
  if (!symbol) return { error: copy.ledger.errors.instrument };
  if (quantity === null || quantity <= 0) return { error: copy.ledger.errors.amount };

  try {
    await trade(user.id, { side, accountId, symbol, quantity });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "INSUFFICIENT_FUNDS") return { error: copy.ledger.errors.insufficient };
    if (code === "INSUFFICIENT_POSITION") return { error: copy.ledger.errors.position };
    if (code === "INSTRUMENT_NOT_FOUND") return { error: copy.ledger.errors.instrument };
    return { error: copy.ledger.errors.generic };
  }

  revalidatePath("/client");
  revalidatePath("/client/accounts");
  revalidatePath("/client/holdings");
  revalidatePath("/client/portfolio");
  revalidatePath("/client/transactions");
  const confirmation = interpolate(
    side === "Buy" ? copy.ledger.success.buy : copy.ledger.success.sell,
    { quantity, symbol }
  );
  redirect(`/client/holdings?ok=trade&m=${encodeURIComponent(confirmation)}`);
}
