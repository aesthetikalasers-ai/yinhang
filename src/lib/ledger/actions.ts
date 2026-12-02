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
import { fxRates, type Currency } from "@/lib/client-data";
import { recordDeposit, trade, transfer } from "./store";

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
  revalidatePath("/client/transactions");
  revalidatePath("/client/profile");
}

/** Move money to another client's account, addressed by their client number. */
export async function transferAction(_previous: LedgerState, formData: FormData): Promise<LedgerState> {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.status === "frozen") return { error: "This account is frozen." };

  const accountId = String(formData.get("accountId") ?? "").trim();
  const toClientNumber = String(formData.get("toClientNumber") ?? "").trim();
  const amount = parseAmount(formData.get("amount"));
  const reference = String(formData.get("reference") ?? "");

  if (!accountId) return { error: "Choose an account to transfer from." };
  if (!toClientNumber) return { error: "Enter the recipient's client number." };
  if (amount === null || amount <= 0) return { error: "Enter an amount greater than zero." };
  if (amount > MAX_AMOUNT) return { error: "The amount is too large." };

  try {
    const result = await transfer(user.id, { fromAccountId: accountId, toClientNumber, amount, reference });
    refreshViews();
    return { success: `Sent ${amount.toFixed(2)} to ${result.recipient.clientNumber}.` };
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "RECIPIENT_NOT_FOUND") return { error: "No client was found with that client number." };
    if (code === "SAME_ACCOUNT") return { error: "You cannot transfer to your own account." };
    if (code === "INSUFFICIENT_FUNDS") return { error: "Your available balance is too low for this transfer." };
    if (code === "CURRENCY_MISMATCH") return { error: "The recipient's account holds a different currency." };
    if (code === "ACCOUNT_NOT_FOUND") return { error: "That account could not be found." };
    return { error: "The transfer could not be completed. Please try again." };
  }
}

export async function depositAction(_previous: LedgerState, formData: FormData): Promise<LedgerState> {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.status === "frozen") return { error: "This account is frozen." };

  const accountId = String(formData.get("accountId") ?? "").trim();
  const amount = parseAmount(formData.get("amount"));
  const reference = String(formData.get("reference") ?? "");

  if (!accountId) return { error: "Choose an account." };
  if (amount === null || amount <= 0) return { error: "Enter an amount greater than zero." };
  if (amount > MAX_AMOUNT) return { error: "The amount is too large." };

  try {
    await recordDeposit(user.id, accountId, amount, reference);
  } catch {
    return { error: "The deposit could not be recorded. Please try again." };
  }

  refreshViews();
  return { success: "Deposit recorded." };
}

export async function tradeAction(_previous: LedgerState, formData: FormData): Promise<LedgerState> {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.status === "frozen") return { error: "This account is frozen." };

  const side = String(formData.get("side") ?? "");
  const accountId = String(formData.get("accountId") ?? "").trim();
  const symbol = String(formData.get("symbol") ?? "").trim();
  const quantity = parseAmount(formData.get("quantity"));

  if (side !== "Buy" && side !== "Sell") return { error: "Choose buy or sell." };
  if (!accountId) return { error: "Choose a settlement account." };
  if (!symbol) return { error: "Choose an instrument." };
  if (quantity === null || quantity <= 0) return { error: "Enter a quantity greater than zero." };

  try {
    await trade(user.id, { side, accountId, symbol, quantity });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "INSUFFICIENT_FUNDS") return { error: "The settlement account does not have enough available cash." };
    if (code === "INSUFFICIENT_POSITION") return { error: "You do not hold that many units." };
    if (code === "INSTRUMENT_NOT_FOUND") return { error: "That instrument is not available." };
    return { error: "The order could not be executed. Please try again." };
  }

  revalidatePath("/client");
  revalidatePath("/client/accounts");
  revalidatePath("/client/holdings");
  revalidatePath("/client/portfolio");
  revalidatePath("/client/transactions");
  return { success: `${side === "Buy" ? "Bought" : "Sold"} ${quantity} ${symbol}.` };
}
