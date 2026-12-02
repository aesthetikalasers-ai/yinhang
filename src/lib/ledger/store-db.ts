/**
 * PostgreSQL implementation of the account ledger.
 *
 * Mirrors `./store.ts`. Money movements run inside a single `$transaction`, so
 * a balance update, a position change and the resulting ledger entry either all
 * land or none of them do — the file store had to emulate this with a mutex.
 */

import { fxRates, type Currency } from "@/lib/client-data";
import { prisma } from "@/lib/db";
import { instrumentBySymbol } from "./instruments";
import type { Ledger, LedgerAccount, LedgerHolding, LedgerTransaction } from "./store";

type AccountRow = {
  id: string;
  maskedNumber: string;
  name: string;
  type: string;
  currency: string;
  balance: unknown;
  available: unknown;
  openedAt: Date;
};

type TxRow = {
  id: string;
  description: string;
  type: string;
  amount: unknown;
  currency: string;
  status: string;
  occurredAt: Date;
  account: { maskedNumber: string } | null;
};

type PositionRow = { symbol: string; quantity: unknown; averageCost: unknown };

const num = (value: unknown): number => Number(value ?? 0);
const round2 = (value: number) => Math.round(value * 100) / 100;

const displayDate = (date: Date) =>
  date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

/** Ledger status vocabulary -> schema enum. */
const statusFromDb = (status: string) =>
  status === "POSTED" ? "Settled" : status === "CANCELLED" ? "Cancelled" : "Pending";

/**
 * Schema enum -> the vocabulary the portal renders and filters on.
 *
 * Without this the transactions table would print `BUY` / `DEPOSIT_RECORDED`
 * and the Buys / Sells filter chips would never match.
 */
const TYPE_FROM_DB: Record<string, LedgerTransaction["type"]> = {
  BUY: "Buy",
  SELL: "Sell",
  FEE: "Fee",
  TAX: "Fee",
  DEPOSIT_RECORDED: "Deposit",
  WITHDRAWAL_RECORDED: "Withdrawal",
  TRANSFER_IN: "Transfer",
  TRANSFER_OUT: "Transfer",
  ADJUSTMENT: "Transfer",
  REVERSAL: "Transfer",
  INTEREST: "Deposit",
  COUPON: "Deposit",
  DIVIDEND: "Deposit",
  OTHER: "Transfer"
};

const typeFromDb = (type: string): LedgerTransaction["type"] => TYPE_FROM_DB[type] ?? "Transfer";

function toAccount(row: AccountRow): LedgerAccount {
  return {
    id: row.id,
    maskedNumber: row.maskedNumber,
    name: row.name,
    type: row.type === "Deposit" ? "Deposit" : "Current",
    currency: row.currency as Currency,
    balance: num(row.balance),
    available: num(row.available),
    openedOn: displayDate(row.openedAt),
    occurredAt: row.openedAt.toISOString()
  };
}

function toTransaction(row: TxRow): LedgerTransaction {
  return {
    id: row.id,
    occurredAt: row.occurredAt.toISOString(),
    date: displayDate(row.occurredAt),
    description: row.description,
    type: typeFromDb(row.type),
    account: row.account?.maskedNumber ?? "",
    amount: num(row.amount),
    currency: row.currency as Currency,
    status: statusFromDb(row.status) as LedgerTransaction["status"]
  };
}

const transactionSelect = {
  id: true,
  description: true,
  type: true,
  amount: true,
  currency: true,
  status: true,
  occurredAt: true,
  account: { select: { maskedNumber: true } }
} as const;

export async function getLedger(userId: string): Promise<Ledger> {
  const [accounts, transactions, positions] = await Promise.all([
    prisma.appBankAccount.findMany({ where: { ownerId: userId }, orderBy: { openedAt: "asc" } }),
    prisma.appTransaction.findMany({
      where: { ownerId: userId },
      orderBy: { occurredAt: "desc" },
      select: transactionSelect
    }),
    prisma.appPosition.findMany({ where: { ownerId: userId }, orderBy: { symbol: "asc" } })
  ]);

  return {
    accounts: accounts.map(toAccount),
    transactions: transactions.map(toTransaction),
    holdings: positions.map((row: PositionRow): LedgerHolding => ({
      symbol: row.symbol,
      quantity: num(row.quantity),
      averageCost: num(row.averageCost)
    }))
  };
}

async function nextMaskedNumber(ownerId: string): Promise<string> {
  const taken = new Set(
    (await prisma.appBankAccount.findMany({ where: { ownerId }, select: { maskedNumber: true } })).map(
      (row) => row.maskedNumber
    )
  );
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const digits = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
    const candidate = `•••• ${digits}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `•••• ${Date.now().toString().slice(-4)}`;
}

export async function openAccount(
  userId: string,
  input: { type: "Current" | "Deposit"; currency: Currency; openingAmount: number }
): Promise<LedgerAccount> {
  const amount = round2(Math.max(0, input.openingAmount));
  const maskedNumber = await nextMaskedNumber(userId);

  const account = await prisma.$transaction(async (tx) => {
    const created = await tx.appBankAccount.create({
      data: {
        ownerId: userId,
        maskedNumber,
        name: input.type === "Current" ? "Private Current Account" : "Term Deposit",
        type: input.type,
        currency: input.currency,
        balance: amount,
        available: amount,
        status: "ACTIVE"
      }
    });

    if (amount > 0) {
      await tx.appTransaction.create({
        data: {
          ownerId: userId,
          accountId: created.id,
          description: "Opening deposit",
          type: "DEPOSIT_RECORDED",
          amount,
          currency: input.currency,
          status: "POSTED"
        }
      });
    }

    return created;
  });

  return toAccount(account);
}

export async function recordDeposit(
  userId: string,
  accountId: string,
  amount: number,
  reference: string
): Promise<LedgerTransaction> {
  const value = round2(amount);

  const created = await prisma.$transaction(async (tx) => {
    const account = await tx.appBankAccount.findFirst({ where: { id: accountId, ownerId: userId } });
    if (!account) throw new Error("ACCOUNT_NOT_FOUND");

    await tx.appBankAccount.update({
      where: { id: account.id },
      data: {
        balance: { increment: value },
        available: { increment: value }
      }
    });

    return tx.appTransaction.create({
      data: {
        ownerId: userId,
        accountId: account.id,
        description: reference.trim() || "Incoming transfer",
        type: "DEPOSIT_RECORDED",
        amount: value,
        currency: account.currency,
        status: "POSTED"
      },
      select: {
        id: true,
        description: true,
        type: true,
        amount: true,
        currency: true,
        status: true,
        occurredAt: true,
        account: { select: { maskedNumber: true } }
      }
    });
  }, { maxWait: 10_000, timeout: 20_000 });

  return toTransaction(created);
}

export async function trade(
  userId: string,
  input: { side: "Buy" | "Sell"; accountId: string; symbol: string; quantity: number }
): Promise<{ transaction: LedgerTransaction; holding: LedgerHolding | null }> {
  const instrument = instrumentBySymbol(input.symbol);
  if (!instrument) throw new Error("INSTRUMENT_NOT_FOUND");

  const quantity = round2(input.quantity);
  if (!(quantity > 0)) throw new Error("INVALID_QUANTITY");

  const gross = round2(quantity * instrument.price);

  const result = await prisma.$transaction(async (tx) => {
    const account = await tx.appBankAccount.findFirst({ where: { id: input.accountId, ownerId: userId } });
    if (!account) throw new Error("ACCOUNT_NOT_FOUND");

    const settlement = round2(
      (gross * fxRates[instrument.currency]) / fxRates[account.currency as Currency]
    );
    const available = num(account.available);

    const existing = await tx.appPosition.findUnique({
      where: { ownerId_symbol: { ownerId: userId, symbol: instrument.symbol } }
    });
    const heldQty = existing ? num(existing.quantity) : 0;

    let settlementAmount: number;

    if (input.side === "Buy") {
      if (settlement > available + 0.005) throw new Error("INSUFFICIENT_FUNDS");

      const nextQty = round2(heldQty + quantity);
      const nextAverage = round2(
        ((existing ? num(existing.averageCost) * heldQty : 0) + gross) / nextQty
      );

      if (existing) {
        await tx.appPosition.update({
          where: { ownerId_symbol: { ownerId: userId, symbol: instrument.symbol } },
          data: { quantity: nextQty, averageCost: nextAverage }
        });
      } else {
        await tx.appPosition.create({
          data: {
            ownerId: userId,
            symbol: instrument.symbol,
            quantity: nextQty,
            averageCost: nextAverage
          }
        });
      }

      settlementAmount = -settlement;
    } else {
      if (heldQty + 0.005 < quantity) throw new Error("INSUFFICIENT_POSITION");

      const nextQty = round2(heldQty - quantity);
      if (nextQty > 0) {
        await tx.appPosition.update({
          where: { ownerId_symbol: { ownerId: userId, symbol: instrument.symbol } },
          data: { quantity: nextQty }
        });
      } else {
        await tx.appPosition.delete({
          where: { ownerId_symbol: { ownerId: userId, symbol: instrument.symbol } }
        });
      }

      settlementAmount = settlement;
    }

    await tx.appBankAccount.update({
      where: { id: account.id },
      data: {
        balance: { increment: settlementAmount },
        available: { increment: settlementAmount }
      }
    });

    const created = await tx.appTransaction.create({
      data: {
        ownerId: userId,
        accountId: account.id,
        description: `${input.side === "Buy" ? "Purchase" : "Sale"} — ${instrument.name}`,
        type: input.side === "Buy" ? "BUY" : "SELL",
        amount: settlementAmount,
        currency: account.currency,
        status: "POSTED"
      },
      select: transactionSelect
    });

    const position = await tx.appPosition.findUnique({
      where: { ownerId_symbol: { ownerId: userId, symbol: instrument.symbol } }
    });

    return { created, position };
  }, { maxWait: 10_000, timeout: 20_000 });

  return {
    transaction: toTransaction(result.created),
    holding: result.position
      ? {
          symbol: result.position.symbol,
          quantity: num(result.position.quantity),
          averageCost: num(result.position.averageCost)
        }
      : null
  };
}

/**
 * Guarantee the client holds one current account, opening it if missing.
 * Used at registration; the portal never exposes a second one.
 */
export async function ensureClientAccount(userId: string): Promise<LedgerAccount> {
  const existing = await prisma.appBankAccount.findFirst({
    where: { ownerId: userId, type: "Current" },
    orderBy: { openedAt: "asc" }
  });
  if (existing) return toAccount(existing);

  const maskedNumber = await nextMaskedNumber(userId);
  const created = await prisma.appBankAccount.create({
    data: {
      ownerId: userId,
      maskedNumber,
      name: "Private Current Account",
      type: "Current",
      currency: "USD",
      balance: 0,
      available: 0,
      status: "ACTIVE"
    }
  });
  return toAccount(created);
}

export type TransferResult = {
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; maskedNumber: string };
};

/**
 * Move money to another client's account, addressed by their client number.
 * Both sides commit together, so a debit never lands without its credit.
 */
export async function transfer(
  userId: string,
  input: { fromAccountId: string; toClientNumber: string; amount: number; reference: string }
): Promise<TransferResult> {
  const value = round2(input.amount);
  if (!(value > 0)) throw new Error("INVALID_AMOUNT");

  const result = await prisma.$transaction(async (tx) => {
    const from = await tx.appBankAccount.findFirst({
      where: { id: input.fromAccountId, ownerId: userId }
    });
    if (!from) throw new Error("ACCOUNT_NOT_FOUND");
    if (round2(num(from.available)) + 0.005 < value) throw new Error("INSUFFICIENT_FUNDS");

    const target = await tx.appAccount.findUnique({
      where: { clientNumber: input.toClientNumber.trim() },
      select: {
        id: true,
        clientNumber: true,
        bankAccounts: { orderBy: { openedAt: "asc" }, take: 1 }
      }
    });
    if (!target) throw new Error("RECIPIENT_NOT_FOUND");
    if (target.id === userId) throw new Error("SAME_ACCOUNT");

    const to = target.bankAccounts[0];
    if (!to) throw new Error("RECIPIENT_NOT_FOUND");
    if (to.currency !== from.currency) throw new Error("CURRENCY_MISMATCH");

    await tx.appBankAccount.update({
      where: { id: from.id },
      data: { balance: { decrement: value }, available: { decrement: value } }
    });
    await tx.appBankAccount.update({
      where: { id: to.id },
      data: { balance: { increment: value }, available: { increment: value } }
    });

    const label = input.reference.trim();
    const outgoing = await tx.appTransaction.create({
      data: {
        ownerId: userId,
        accountId: from.id,
        description: label || `Transfer to ${target.clientNumber}`,
        type: "TRANSFER_OUT",
        amount: -value,
        currency: from.currency,
        status: "POSTED"
      },
      select: transactionSelect
    });

    await tx.appTransaction.create({
      data: {
        ownerId: target.id,
        accountId: to.id,
        description: label || `Transfer from ${from.maskedNumber}`,
        type: "TRANSFER_IN",
        amount: value,
        currency: to.currency,
        status: "POSTED"
      }
    });

    return {
      transaction: toTransaction(outgoing),
      recipient: { clientNumber: target.clientNumber, maskedNumber: to.maskedNumber }
    };
  }, { maxWait: 10_000, timeout: 20_000 });

  return result;
}
export async function adjustBalance(
  userId: string,
  accountId: string,
  amount: number,
  reference: string
): Promise<LedgerTransaction> {
  const value = round2(amount);
  if (!Number.isFinite(value) || value === 0) throw new Error("INVALID_AMOUNT");

  const created = await prisma.$transaction(async (tx) => {
    const account = await tx.appBankAccount.findFirst({ where: { id: accountId, ownerId: userId } });
    if (!account) throw new Error("ACCOUNT_NOT_FOUND");

    if (value < 0 && round2(num(account.available) + value) < 0) {
      throw new Error("INSUFFICIENT_FUNDS");
    }

    await tx.appBankAccount.update({
      where: { id: account.id },
      data: { balance: { increment: value }, available: { increment: value } }
    });

    return tx.appTransaction.create({
      data: {
        ownerId: userId,
        accountId: account.id,
        description: reference.trim() || (value > 0 ? "Cash deposit" : "Cash withdrawal"),
        type: value > 0 ? "DEPOSIT_RECORDED" : "WITHDRAWAL_RECORDED",
        amount: value,
        currency: account.currency,
        status: "POSTED"
      },
      select: transactionSelect
    });
  }, { maxWait: 10_000, timeout: 20_000 });

  return toTransaction(created);
}

/**
 * Place a hold for a transfer awaiting operator approval.
 * Available falls immediately; balance moves only when the request is settled.
 */
export async function holdTransfer(
  userId: string,
  input: { accountId: string; toClientNumber: string; amount: number; reference: string }
): Promise<{
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; clientName: string; maskedNumber: string; currency: string };
}> {
  const value = round2(input.amount);
  if (!(value > 0)) throw new Error("INVALID_AMOUNT");

  return prisma.$transaction(async (tx) => {
    const from = await tx.appBankAccount.findFirst({
      where: { id: input.accountId, ownerId: userId }
    });
    if (!from) throw new Error("ACCOUNT_NOT_FOUND");
    if (round2(num(from.available)) + 0.005 < value) throw new Error("INSUFFICIENT_FUNDS");

    const target = await tx.appAccount.findUnique({
      where: { clientNumber: input.toClientNumber.trim() },
      select: {
        id: true,
        clientNumber: true,
        displayName: true,
        bankAccounts: { orderBy: { openedAt: "asc" }, take: 1 }
      }
    });
    if (!target) throw new Error("RECIPIENT_NOT_FOUND");
    if (target.id === userId) throw new Error("SAME_ACCOUNT");
    const to = target.bankAccounts[0];
    if (!to) throw new Error("RECIPIENT_NOT_FOUND");
    if (to.currency !== from.currency) throw new Error("CURRENCY_MISMATCH");

    await tx.appBankAccount.update({
      where: { id: from.id },
      data: { available: { decrement: value } }
    });

    const label = input.reference.trim();
    const created = await tx.appTransaction.create({
      data: {
        ownerId: userId,
        accountId: from.id,
        description: label || `Transfer to ${target.clientNumber} — awaiting approval`,
        type: "TRANSFER_OUT",
        amount: -value,
        currency: from.currency,
        status: "PENDING"
      },
      select: transactionSelect
    });

    return {
      transaction: toTransaction(created),
      recipient: {
        clientNumber: target.clientNumber,
        clientName: target.displayName,
        maskedNumber: to.maskedNumber,
        currency: to.currency
      }
    };
  }, { maxWait: 10_000, timeout: 20_000 });
}


/** Settle an approved hold and credit the recipient in one transaction. */
export async function settleTransfer(
  userId: string,
  transactionId: string,
  toClientNumber: string
): Promise<{
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; maskedNumber: string };
}> {
  return prisma.$transaction(async (tx) => {
    const pending = await tx.appTransaction.findFirst({
      where: { id: transactionId, ownerId: userId, status: "PENDING" },
      select: { ...transactionSelect, accountId: true }
    });
    if (!pending || !pending.accountId) throw new Error("TRANSFER_NOT_PENDING");

    const value = Math.abs(num(pending.amount));
    if (!(value > 0)) throw new Error("INVALID_AMOUNT");

    const from = await tx.appBankAccount.findFirst({
      where: { id: pending.accountId, ownerId: userId }
    });
    if (!from) throw new Error("ACCOUNT_NOT_FOUND");

    const target = await tx.appAccount.findUnique({
      where: { clientNumber: toClientNumber.trim() },
      select: {
        id: true,
        clientNumber: true,
        bankAccounts: { orderBy: { openedAt: "asc" }, take: 1 }
      }
    });
    if (!target) throw new Error("RECIPIENT_NOT_FOUND");
    const to = target.bankAccounts[0];
    if (!to) throw new Error("RECIPIENT_NOT_FOUND");
    if (to.currency !== from.currency) throw new Error("CURRENCY_MISMATCH");

    await tx.appBankAccount.update({
      where: { id: from.id },
      data: { balance: { decrement: value } }
    });
    await tx.appBankAccount.update({
      where: { id: to.id },
      data: { balance: { increment: value }, available: { increment: value } }
    });

    const updated = await tx.appTransaction.update({
      where: { id: pending.id },
      data: { status: "POSTED" },
      select: transactionSelect
    });

    await tx.appTransaction.create({
      data: {
        ownerId: target.id,
        accountId: to.id,
        description: pending.description.replace(" — awaiting approval", "") || `Transfer from ${from.maskedNumber}`,
        type: "TRANSFER_IN",
        amount: value,
        currency: to.currency,
        status: "POSTED"
      }
    });

    return {
      transaction: toTransaction(updated),
      recipient: { clientNumber: target.clientNumber, maskedNumber: to.maskedNumber }
    };
  }, { maxWait: 10_000, timeout: 20_000 });
}

/** Release a rejected hold without moving the balance. */
export async function releaseTransfer(
  userId: string,
  transactionId: string
): Promise<LedgerTransaction> {
  return prisma.$transaction(async (tx) => {
    const pending = await tx.appTransaction.findFirst({
      where: { id: transactionId, ownerId: userId, status: "PENDING" },
      select: { ...transactionSelect, accountId: true }
    });
    if (!pending || !pending.accountId) throw new Error("TRANSFER_NOT_PENDING");

    const value = Math.abs(num(pending.amount));
    await tx.appBankAccount.update({
      where: { id: pending.accountId },
      data: { available: { increment: value } }
    });

    const updated = await tx.appTransaction.update({
      where: { id: pending.id },
      data: { status: "CANCELLED" },
      select: transactionSelect
    });
    return toTransaction(updated);
  }, { maxWait: 10_000, timeout: 20_000 });
}

