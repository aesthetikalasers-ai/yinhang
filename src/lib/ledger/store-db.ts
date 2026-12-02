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
  WITHDRAWAL_RECORDED: "Deposit",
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
  });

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
  });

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
 * Operator-driven credit (positive) or debit (negative) against one account.
 * The debit path refuses to push the available balance below zero.
 */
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
        description: reference.trim() || (value > 0 ? "Operator credit" : "Operator debit"),
        type: value > 0 ? "TRANSFER_IN" : "TRANSFER_OUT",
        amount: value,
        currency: account.currency,
        status: "POSTED"
      },
      select: transactionSelect
    });
  });

  return toTransaction(created);
}
