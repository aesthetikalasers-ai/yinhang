/**
 * Ledger vocabulary → the label a reader sees.
 *
 * The ledger stores an English type ("Buy", "Transfer") and status ("Settled")
 * because that is what its filters and exports use. Printing those straight into
 * a Chinese table leaks the storage vocabulary, so both the client portal and
 * the operator console go through here instead of keeping private copies.
 */

import type { ClientCopy } from "@/lib/i18n/client-copy";

const TYPE_KEYS: Record<string, keyof ClientCopy["transactions"]> = {
  Buy: "typeBuy",
  Sell: "typeSell",
  Dividend: "typeDividend",
  Coupon: "typeCoupon",
  Fee: "typeFee",
  Transfer: "typeTransfer",
  Deposit: "typeDeposit",
  Withdrawal: "typeWithdrawal"
};

const STATUS_KEYS: Record<string, keyof ClientCopy["transactions"]> = {
  Settled: "statusSettled",
  Pending: "statusPending",
  Cancelled: "statusCancelled"
};

export function ledgerTypeLabel(
  type: string,
  copy: ClientCopy["transactions"]
): string {
  const key = TYPE_KEYS[type];
  return key ? String(copy[key]) : type;
}

export function ledgerStatusLabel(
  status: string,
  copy: ClientCopy["transactions"]
): string {
  const key = STATUS_KEYS[status];
  return key ? String(copy[key]) : status;
}