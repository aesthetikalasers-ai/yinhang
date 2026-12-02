"use server";

/**
 * Client-initiated account services.
 *
 * Every action re-reads the session first, so a frozen account cannot open or
 * fund anything even if it still holds a valid cookie.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/user";
import { getClientControls } from "@/lib/client-controls/store";
import { getI18n, interpolate } from "@/lib/i18n";
import { bankingFor } from "@/lib/i18n/banking-copy";
import { createTransferRequest } from "@/lib/transfers/store";
import { holdTransfer, recordDeposit, releaseTransfer, trade } from "./store";

export type LedgerState = { error?: string; success?: string } | null;

const MAX_AMOUNT = 25_000_000;

function parseAmount(raw: FormDataEntryValue | null): number | null {
  const text = String(raw ?? "").trim().replace(/,/g, "");
  if (!text) return 0;
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100) / 100;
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
  if (user.status === "frozen") return { error: "This account is frozen." };

  const { locale } = await getI18n();
  const copy = bankingFor(locale);
  const controls = await getClientControls(user.id);
  if (controls.accountsFrozen) return { error: copy.ledger.errors.accountsRestricted };

  const accountId = String(formData.get("accountId") ?? "").trim();
  const toClientNumber = String(formData.get("toClientNumber") ?? "").trim();
  const amount = parseAmount(formData.get("amount"));
  const reference = String(formData.get("reference") ?? "");

  if (!accountId) return { error: copy.ledger.errors.account };
  if (!toClientNumber) return { error: copy.ledger.errors.recipient };
  if (amount === null || amount <= 0) return { error: copy.ledger.errors.amount };
  if (amount > MAX_AMOUNT) return { error: copy.ledger.errors.amountMax };

  let holdTransactionId: string | null = null;

  try {
    const hold = await holdTransfer(user.id, { accountId, toClientNumber, amount, reference });
    holdTransactionId = hold.transaction.id;

    await createTransferRequest({
      clientId: user.id,
      clientName: user.displayName,
      clientNumber: user.clientNumber,
      fromAccountId: accountId,
      fromAccountMasked: hold.transaction.account,
      currency: hold.transaction.currency,
      toClientNumber: hold.recipient.clientNumber,
      toClientName: hold.recipient.clientName,
      toAccountMasked: hold.recipient.maskedNumber,
      amount,
      reference,
      holdTransactionId
    });

  } catch (error) {
    // Anything that throws before the request is queued has to give the hold
    // back. `redirect()` is deliberately *not* called in here: it signals by
    // throwing, so a catch block would release a hold for a transfer that had
    // in fact been accepted.
    if (holdTransactionId) {
      await releaseTransfer(user.id, holdTransactionId).catch(() => undefined);
    }
    const code = error instanceof Error ? error.message : "";
    if (code === "RECIPIENT_NOT_FOUND") return { error: copy.ledger.errors.recipientNotFound };
    if (code === "SAME_ACCOUNT") return { error: copy.ledger.errors.sameAccount };
    if (code === "INSUFFICIENT_FUNDS") return { error: copy.ledger.errors.insufficient };
    if (code === "CURRENCY_MISMATCH") return { error: copy.ledger.errors.currency };
    if (code === "ACCOUNT_NOT_FOUND") return { error: copy.ledger.errors.account };
    return { error: copy.ledger.errors.generic };
  }

  refreshViews();
  redirect("/client/accounts?ok=transfer");
}

export async function depositAction(_previous: LedgerState, formData: FormData): Promise<LedgerState> {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.status === "frozen") return { error: "This account is frozen." };

  const { locale } = await getI18n();
  const copy = bankingFor(locale);
  const controls = await getClientControls(user.id);
  if (controls.accountsFrozen) return { error: copy.ledger.errors.accountsRestricted };

  const accountId = String(formData.get("accountId") ?? "").trim();
  const amount = parseAmount(formData.get("amount"));
  const reference = String(formData.get("reference") ?? "");

  if (!accountId) return { error: copy.ledger.errors.account };
  if (amount === null || amount <= 0) return { error: copy.ledger.errors.amount };
  if (amount > MAX_AMOUNT) return { error: copy.ledger.errors.amountMax };

  try {
    await recordDeposit(user.id, accountId, amount, reference);
  } catch {
    return { error: copy.ledger.errors.generic };
  }

  refreshViews();
  // The page re-renders after the write, which drops component state, so the
  // confirmation travels in the URL and is rendered by the page.
  redirect("/client/accounts?ok=deposit");
}

export async function tradeAction(_previous: LedgerState, formData: FormData): Promise<LedgerState> {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.status === "frozen") return { error: "This account is frozen." };

  const { locale } = await getI18n();
  const copy = bankingFor(locale);
  const controls = await getClientControls(user.id);
  if (controls.tradingFrozen) return { error: copy.ledger.errors.tradingRestricted };

  const side = String(formData.get("side") ?? "");
  const accountId = String(formData.get("accountId") ?? "").trim();
  const symbol = String(formData.get("symbol") ?? "").trim();
  const quantity = parseAmount(formData.get("quantity"));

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
