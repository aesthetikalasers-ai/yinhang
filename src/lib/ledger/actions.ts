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
import { openAccount, recordDeposit, trade } from "./store";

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

export async function openAccountAction(_previous: LedgerState, formData: FormData): Promise<LedgerState> {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.status === "frozen") return { error: "This account is frozen." };

  const type = String(formData.get("type") ?? "");
  const currency = String(formData.get("currency") ?? "");
  const openingAmount = parseAmount(formData.get("openingAmount"));

  if (type !== "Current" && type !== "Deposit") return { error: "Choose an account type." };
  if (!(currency in fxRates)) return { error: "Choose a supported currency." };
  if (openingAmount === null) return { error: "Enter a valid opening amount." };
  if (openingAmount > MAX_AMOUNT) return { error: "The opening amount is too large." };

  try {
    await openAccount(user.id, { type, currency: currency as Currency, openingAmount });
  } catch {
    return { error: "The account could not be opened. Please try again." };
  }

  refreshViews();
  return { success: "Account opened." };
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
