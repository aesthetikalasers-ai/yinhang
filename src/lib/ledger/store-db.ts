/**
 * PostgreSQL implementation of the account ledger.
 *
 * Mirrors `./store.ts`. Money movements run inside a single `$transaction`, so
 * a balance update, a position change and the resulting ledger entry either all
 * land or none of them do — the file store had to emulate this with a mutex.
 */

import { fxRates, type Currency } from "@/lib/client-data";
import { prisma } from "@/lib/db";
import { decimalToMinor, normalizeAmount } from "@/lib/money";
import { dbGetRequest, dbInsertRequest, dbMarkDecision } from "@/lib/transfers/store-db";
import type { TransferRequest } from "@/lib/transfers/store";
import { instrumentBySymbol } from "./instruments";
import { postEntry, SYSTEM_ACCOUNTS } from "./postings";
import type { Ledger, LedgerAccount, LedgerHolding, LedgerTransaction } from "./store";

/**
 * Transaction client of the extended Prisma client (see `transfers/store-db.ts`
 * for why `Prisma.TransactionClient` cannot be used here).
 */
type Tx = Omit<
  typeof prisma,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>;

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
/** Amounts are rounded through integer cents, never by binary arithmetic. */
const round2 = normalizeAmount;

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

/**
 * Full account number, e.g. `MHZB-4821-6707`.
 *
 * The client sees their own account in full. The column is still called
 * `maskedNumber` for historical reasons; it holds the complete number.
 */
async function nextAccountNumber(ownerId: string): Promise<string> {
  const taken = new Set(
    (await prisma.appBankAccount.findMany({ where: { ownerId }, select: { maskedNumber: true } })).map(
      (row) => row.maskedNumber
    )
  );
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const first = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
    const second = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
    const candidate = `MHZB-${first}-${second}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `MHZB-${Date.now().toString().slice(-4)}-${String(Math.floor(Math.random() * 10000)).padStart(4, "0")}`;
}

export async function openAccount(
  userId: string,
  input: { type: "Current" | "Deposit"; currency: Currency; openingAmount: number }
): Promise<LedgerAccount> {
  const amount = round2(Math.max(0, input.openingAmount));
  const maskedNumber = await nextAccountNumber(userId);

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

      await postEntry(tx, {
        kind: "OPENING",
        description: "Opening balance",
        idempotencyKey: `opening:${created.id}`,
        postings: [
          { accountId: created.id, direction: "DEBIT", amount, currency: input.currency },
          { systemAccount: SYSTEM_ACCOUNTS.opening, direction: "CREDIT", amount, currency: input.currency }
        ]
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

    const created = await tx.appTransaction.create({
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

    await postEntry(tx, {
      kind: "DEPOSIT",
      description: reference.trim() || "Incoming transfer",
      idempotencyKey: `txn:${created.id}`,
      postings: [
        { accountId: account.id, direction: "DEBIT", amount: value, currency: account.currency },
        { systemAccount: SYSTEM_ACCOUNTS.cash, direction: "CREDIT", amount: value, currency: account.currency }
      ]
    });

    return created;
  }, TX_OPTIONS);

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
        // Increment rather than write the absolute quantity: two orders placed
        // at the same moment would otherwise both write the same total and one
        // purchase would vanish. `averageCost` is still derived from the read
        // above, so under concurrency it is a close approximation, not a
        // substitute for an order-level ledger.
        await tx.appPosition.update({
          where: { ownerId_symbol: { ownerId: userId, symbol: instrument.symbol } },
          data: { quantity: { increment: quantity }, averageCost: nextAverage }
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

      // Conditional decrement: the balance check above is only advisory, the
      // write itself has to refuse a sale that another order already consumed.
      const sold = await tx.appPosition.updateMany({
        where: {
          ownerId: userId,
          symbol: instrument.symbol,
          quantity: { gte: quantity }
        },
        data: { quantity: { decrement: quantity } }
      });
      if (sold.count !== 1) throw new Error("INSUFFICIENT_POSITION");

      const left = await tx.appPosition.findUnique({
        where: { ownerId_symbol: { ownerId: userId, symbol: instrument.symbol } },
        select: { quantity: true }
      });
      if (left && num(left.quantity) <= 0.0000000001) {
        await tx.appPosition.delete({
          where: { ownerId_symbol: { ownerId: userId, symbol: instrument.symbol } }
        });
      }

      settlementAmount = settlement;
    }

    if (settlementAmount < 0) {
      const debited = await tx.appBankAccount.updateMany({
        where: { id: account.id, available: { gte: -settlementAmount } },
        data: {
          balance: { increment: settlementAmount },
          available: { increment: settlementAmount }
        }
      });
      if (debited.count !== 1) throw new Error("INSUFFICIENT_FUNDS");
    } else {
      await tx.appBankAccount.update({
        where: { id: account.id },
        data: {
          balance: { increment: settlementAmount },
          available: { increment: settlementAmount }
        }
      });
    }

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

    const traded = Math.abs(settlementAmount);
    await postEntry(tx, {
      kind: "TRADE",
      description: `${input.side === "Buy" ? "Purchase" : "Sale"} — ${instrument.name}`,
      idempotencyKey: `txn:${created.id}`,
      postings:
        settlementAmount < 0
          ? [
              { accountId: account.id, direction: "CREDIT", amount: traded, currency: account.currency },
              { systemAccount: SYSTEM_ACCOUNTS.securities, direction: "DEBIT", amount: traded, currency: account.currency }
            ]
          : [
              { accountId: account.id, direction: "DEBIT", amount: traded, currency: account.currency },
              { systemAccount: SYSTEM_ACCOUNTS.securities, direction: "CREDIT", amount: traded, currency: account.currency }
            ]
    });

    return { created, position };
  }, TX_OPTIONS);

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

  const maskedNumber = await nextAccountNumber(userId);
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
    if (decimalToMinor(from.available) < decimalToMinor(value)) throw new Error("INSUFFICIENT_FUNDS");

    const target = await tx.appAccount.findUnique({
      where: { clientNumber: input.toClientNumber.trim() },
      select: {
        id: true,
        clientNumber: true,
        bankAccounts: { orderBy: { openedAt: "asc" } }
      }
    });
    if (!target) throw new Error("RECIPIENT_NOT_FOUND");
    if (target.id === userId) throw new Error("SAME_ACCOUNT");

    const to =
      target.bankAccounts.find((account) => account.type === "Current") ?? target.bankAccounts[0];
    if (!to) throw new Error("RECIPIENT_NOT_FOUND");
    if (to.currency !== from.currency) throw new Error("CURRENCY_MISMATCH");

    // The available-balance check above cannot reserve funds; this write is the
    // only place that can guarantee the debit is covered.
    const debited = await tx.appBankAccount.updateMany({
      where: { id: from.id, available: { gte: value } },
      data: { balance: { decrement: value }, available: { decrement: value } }
    });
    if (debited.count !== 1) throw new Error("INSUFFICIENT_FUNDS");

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

    await postEntry(tx, {
      kind: "TRANSFER",
      description: label || `Transfer to ${target.clientNumber}`,
      idempotencyKey: `txn:${outgoing.id}`,
      postings: [
        { accountId: from.id, direction: "CREDIT", amount: value, currency: from.currency },
        { accountId: to.id, direction: "DEBIT", amount: value, currency: to.currency }
      ]
    });

    return {
      transaction: toTransaction(outgoing),
      recipient: { clientNumber: target.clientNumber, maskedNumber: to.maskedNumber }
    };
  }, TX_OPTIONS);

  return result;
}
export async function adjustBalance(
  userId: string,
  accountId: string,
  amount: number,
  reference: string,
  idempotencyKey?: string
): Promise<LedgerTransaction> {
  const value = round2(amount);
  if (!Number.isFinite(value) || value === 0) throw new Error("INVALID_AMOUNT");

  const created = await prisma.$transaction(async (tx) => {
    const account = await tx.appBankAccount.findFirst({ where: { id: accountId, ownerId: userId } });
    if (!account) throw new Error("ACCOUNT_NOT_FOUND");

    if (value < 0) {
      // Conditional debit: a negative adjustment must not be able to take the
      // account below zero when another instruction settles first.
      const debited = await tx.appBankAccount.updateMany({
        where: { id: account.id, available: { gte: -value } },
        data: { balance: { increment: value }, available: { increment: value } }
      });
      if (debited.count !== 1) throw new Error("INSUFFICIENT_FUNDS");
    } else {
      await tx.appBankAccount.update({
        where: { id: account.id },
        data: { balance: { increment: value }, available: { increment: value } }
      });
    }

    const created = await tx.appTransaction.create({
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

    const magnitude = Math.abs(value);
    await postEntry(tx, {
      kind: value > 0 ? "DEPOSIT" : "WITHDRAWAL",
      description: reference.trim() || (value > 0 ? "Cash deposit" : "Cash withdrawal"),
      idempotencyKey: idempotencyKey ?? `txn:${created.id}`,
      postings:
        value > 0
          ? [
              { accountId: account.id, direction: "DEBIT", amount: magnitude, currency: account.currency },
              { systemAccount: SYSTEM_ACCOUNTS.adjustments, direction: "CREDIT", amount: magnitude, currency: account.currency }
            ]
          : [
              { accountId: account.id, direction: "CREDIT", amount: magnitude, currency: account.currency },
              { systemAccount: SYSTEM_ACCOUNTS.adjustments, direction: "DEBIT", amount: magnitude, currency: account.currency }
            ]
    });

    return created;
  }, TX_OPTIONS);

  return toTransaction(created);
}

/**
 * Place a hold for a transfer awaiting operator approval.
 * Available falls immediately; balance moves only when the request is settled.
 */
async function holdInTx(
  tx: Tx,
  userId: string,
  input: { accountId: string; toClientNumber: string; amount: number; reference: string }
): Promise<{
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; clientName: string; maskedNumber: string; currency: string };
}> {
  const value = round2(input.amount);
  if (!(value > 0)) throw new Error("INVALID_AMOUNT");

  const from = await tx.appBankAccount.findFirst({
    where: { id: input.accountId, ownerId: userId }
  });
    if (!from) throw new Error("ACCOUNT_NOT_FOUND");
    if (decimalToMinor(from.available) < decimalToMinor(value)) throw new Error("INSUFFICIENT_FUNDS");

    const target = await tx.appAccount.findUnique({
      where: { clientNumber: input.toClientNumber.trim() },
      select: {
        id: true,
        clientNumber: true,
        displayName: true,
        bankAccounts: { orderBy: { openedAt: "asc" } }
      }
    });
    if (!target) throw new Error("RECIPIENT_NOT_FOUND");
    if (target.id === userId) throw new Error("SAME_ACCOUNT");
    const to =
      target.bankAccounts.find((account) => account.type === "Current") ?? target.bankAccounts[0];
    if (!to) throw new Error("RECIPIENT_NOT_FOUND");
    if (to.currency !== from.currency) throw new Error("CURRENCY_MISMATCH");

    // A hold reserves available funds; only the conditional write can prevent
    // two instructions from reserving the same balance.
    const held = await tx.appBankAccount.updateMany({
      where: { id: from.id, available: { gte: value } },
      data: { available: { decrement: value } }
    });
    if (held.count !== 1) throw new Error("INSUFFICIENT_FUNDS");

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
}


/** Settle an approved hold and credit the recipient, inside the caller's transaction. */
async function settleInTx(
  tx: Tx,
  userId: string,
  transactionId: string,
  toClientNumber: string
): Promise<{
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; maskedNumber: string };
}> {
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
      bankAccounts: { orderBy: { openedAt: "asc" } }
    }
  });
  if (!target) throw new Error("RECIPIENT_NOT_FOUND");
  const to =
    target.bankAccounts.find((account) => account.type === "Current") ?? target.bankAccounts[0];
  if (!to) throw new Error("RECIPIENT_NOT_FOUND");
  if (to.currency !== from.currency) throw new Error("CURRENCY_MISMATCH");

  // The status transition is the lock: two approvals of the same request
  // cannot both settle, because only one of them can move PENDING -> POSTED.
  const settled = await tx.appTransaction.updateMany({
    where: { id: pending.id, ownerId: userId, status: "PENDING" },
    data: { status: "POSTED" }
  });
  if (settled.count !== 1) throw new Error("TRANSFER_NOT_PENDING");

  await tx.appBankAccount.update({
    where: { id: from.id },
    data: { balance: { decrement: value } }
  });
  await tx.appBankAccount.update({
    where: { id: to.id },
    data: { balance: { increment: value }, available: { increment: value } }
  });

  const updated = await tx.appTransaction.findUnique({
    where: { id: pending.id },
    select: transactionSelect
  });
  if (!updated) throw new Error("TRANSFER_NOT_PENDING");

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

  await postEntry(tx, {
    kind: "TRANSFER",
    description: pending.description.replace(" — awaiting approval", "") || `Transfer from ${from.maskedNumber}`,
    idempotencyKey: `transfer:${pending.id}`,
    postings: [
      { accountId: from.id, direction: "CREDIT", amount: value, currency: from.currency },
      { accountId: to.id, direction: "DEBIT", amount: value, currency: to.currency }
    ]
  });

  return {
    transaction: toTransaction(updated),
    recipient: { clientNumber: target.clientNumber, maskedNumber: to.maskedNumber }
  };
}

/** Release a rejected hold without moving the balance, inside the caller's transaction. */
async function releaseInTx(
  tx: Tx,
  userId: string,
  transactionId: string
): Promise<LedgerTransaction> {
  const pending = await tx.appTransaction.findFirst({
    where: { id: transactionId, ownerId: userId, status: "PENDING" },
    select: { ...transactionSelect, accountId: true }
  });
  if (!pending || !pending.accountId) throw new Error("TRANSFER_NOT_PENDING");

  const value = Math.abs(num(pending.amount));
  // Same guard in reverse: a request can only be released while it is still
  // pending, so a rejection and an approval cannot both take effect.
  const released = await tx.appTransaction.updateMany({
    where: { id: pending.id, ownerId: userId, status: "PENDING" },
    data: { status: "CANCELLED" }
  });
  if (released.count !== 1) throw new Error("TRANSFER_NOT_PENDING");

  await tx.appBankAccount.update({
    where: { id: pending.accountId },
    data: { available: { increment: value } }
  });

  const updated = await tx.appTransaction.findUnique({
    where: { id: pending.id },
    select: transactionSelect
  });
  if (!updated) throw new Error("TRANSFER_NOT_PENDING");
  return toTransaction(updated);
}

/**
 * Interactive transaction budget.
 *
 * Every statement is a network round trip to the pooler, and a money movement
 * writes several (account, position, ledger entry, postings). 20 s was tight
 * enough that a slow round trip closed the transaction mid-flight (P2028), so the
 * budget is 60 s. It only bounds the commit, not how long a caller may wait.
 */
const TX_OPTIONS = { maxWait: 15_000, timeout: 60_000 } as const;

/** Place a hold for a transfer awaiting operator approval. */
export async function holdTransfer(
  userId: string,
  input: { accountId: string; toClientNumber: string; amount: number; reference: string }
): Promise<{
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; clientName: string; maskedNumber: string; currency: string };
}> {
  return prisma.$transaction((tx) => holdInTx(tx, userId, input), TX_OPTIONS);
}

/**
 * The client request path: reserve the funds and record the request in one
 * commit, so the queue and the ledger can never disagree.
 */
export async function holdTransferWithRequest(
  userId: string,
  input: {
    accountId: string;
    toClientNumber: string;
    amount: number;
    reference: string;
    clientName: string;
    clientNumber: string;
  }
): Promise<{
  request: TransferRequest;
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; clientName: string; maskedNumber: string; currency: string };
}> {
  return prisma.$transaction(async (tx) => {
    const held = await holdInTx(tx, userId, input);
    const request = await dbInsertRequest(tx, {
      clientId: userId,
      clientName: input.clientName,
      clientNumber: input.clientNumber,
      fromAccountId: input.accountId,
      fromAccountMasked: held.transaction.account,
      currency: held.transaction.currency,
      toClientNumber: held.recipient.clientNumber,
      toClientName: held.recipient.clientName,
      toAccountMasked: held.recipient.maskedNumber,
      amount: round2(input.amount),
      reference: input.reference.trim(),
      holdTransactionId: held.transaction.id
    });
    return { ...held, request };
  }, TX_OPTIONS);
}

/** Settle an approved hold and credit the recipient. */
export async function settleTransfer(
  userId: string,
  transactionId: string,
  toClientNumber: string
): Promise<{
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; maskedNumber: string };
}> {
  return prisma.$transaction((tx) => settleInTx(tx, userId, transactionId, toClientNumber), TX_OPTIONS);
}

/**
 * Operator approval: settle the hold and mark the request APPROVED in one
 * commit. Two operators approving at once cannot both succeed.
 */
export async function settleTransferRequest(
  requestId: string,
  operator: string
): Promise<{
  request: TransferRequest;
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; maskedNumber: string };
}> {
  return prisma.$transaction(async (tx) => {
    const request = await dbGetRequest(tx, requestId);
    if (!request) throw new Error("REQUEST_NOT_FOUND");
    if (request.status !== "PENDING" || !request.holdTransactionId) {
      throw new Error("REQUEST_NOT_PENDING");
    }

    const settled = await settleInTx(tx, request.clientId, request.holdTransactionId, request.toClientNumber);
    const marked = await dbMarkDecision(tx, request.id, "APPROVED", operator, null);
    if (marked !== 1) throw new Error("REQUEST_NOT_PENDING");

    return {
      ...settled,
      request: {
        ...request,
        status: "APPROVED",
        decidedAt: new Date().toISOString(),
        decidedBy: operator,
        decisionReason: null
      }
    };
  }, TX_OPTIONS);
}

/** Release a rejected hold without moving the balance. */
export async function releaseTransfer(
  userId: string,
  transactionId: string
): Promise<LedgerTransaction> {
  return prisma.$transaction((tx) => releaseInTx(tx, userId, transactionId), TX_OPTIONS);
}

/** Operator rejection: release the hold and mark the request REJECTED atomically. */
export async function rejectTransferRequest(
  requestId: string,
  operator: string,
  reason: string
): Promise<{ request: TransferRequest; transaction: LedgerTransaction }> {
  const trimmed = reason.trim().slice(0, 500);

  return prisma.$transaction(async (tx) => {
    const request = await dbGetRequest(tx, requestId);
    if (!request) throw new Error("REQUEST_NOT_FOUND");
    if (request.status !== "PENDING" || !request.holdTransactionId) {
      throw new Error("REQUEST_NOT_PENDING");
    }

    const transaction = await releaseInTx(tx, request.clientId, request.holdTransactionId);
    const marked = await dbMarkDecision(tx, request.id, "REJECTED", operator, trimmed);
    if (marked !== 1) throw new Error("REQUEST_NOT_PENDING");

    return {
      transaction,
      request: {
        ...request,
        status: "REJECTED",
        decidedAt: new Date().toISOString(),
        decidedBy: operator,
        decisionReason: trimmed || null
      }
    };
  }, TX_OPTIONS);
}

