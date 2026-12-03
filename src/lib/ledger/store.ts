/**
 * Per-client account ledger.
 *
 * Accounts and their cash movements live in `.data/ledger.json`, keyed by user
 * id, so every figure shown in the portal is derived from records the client
 * actually created. There is no reference portfolio: a new client starts empty.
 *
 * Swap this module for the Prisma `FinancialAccount` / `PortfolioTransaction`
 * models when the database is connected; callers only use the exports below.
 */

import { randomBytes, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fxRates, type Currency } from "@/lib/client-data";
import { normalizeAmount } from "@/lib/money";
import { instrumentBySymbol } from "./instruments";
import { getDataDir } from "@/lib/storage/data-dir";

export type LedgerAccount = {
  id: string;
  maskedNumber: string;
  name: string;
  type: "Current" | "Deposit";
  currency: Currency;
  balance: number;
  available: number;
  openedOn: string;
  occurredAt: string;
};

export type LedgerTransaction = {
  id: string;
  occurredAt: string;
  date: string;
  description: string;
  type: "Deposit" | "Withdrawal" | "Transfer" | "Fee" | "Buy" | "Sell";
  account: string;
  amount: number;
  currency: Currency;
  status: "Settled" | "Pending" | "Cancelled";
};

export type LedgerHolding = {
  symbol: string;
  quantity: number;
  /** Average cost per unit, in the instrument's own currency. */
  averageCost: number;
};

export type Ledger = {
  accounts: LedgerAccount[];
  transactions: LedgerTransaction[];
  holdings: LedgerHolding[];
};

const DATA_DIR = getDataDir();
const LEDGER_FILE = path.join(DATA_DIR, "ledger.json");

let queue: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readAll(): Promise<Record<string, Ledger>> {
  try {
    const raw = await fs.readFile(LEDGER_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, Ledger>) : {};
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

async function writeAll(data: Record<string, Ledger>): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(LEDGER_FILE, JSON.stringify(data, null, 2), "utf8");
}

const displayDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const round2 = normalizeAmount;

/**
 * The account an internal transfer lands in. Clients normally hold a single
 * current account, but older records may also carry a deposit account, so the
 * "first account" is not a safe target: pick the current account explicitly.
 */
function primaryAccount(ledger: Ledger | undefined): LedgerAccount | null {
  if (!ledger) return null;
  return ledger.accounts.find((item) => item.type === "Current") ?? ledger.accounts[0] ?? null;
}

async function fileGetLedger(userId: string): Promise<Ledger> {
  const all = await readAll();
  const ledger = all[userId];
  if (!ledger) return { accounts: [], transactions: [], holdings: [] };
  return {
    accounts: ledger.accounts ?? [],
    transactions: ledger.transactions ?? [],
    holdings: ledger.holdings ?? []
  };
}

/**
 * Full account number, e.g. `MHZB-4821-6707`.
 *
 * The client sees their own account in full — only the stored *field name* is a
 * legacy of when this string was masked. Never render it shortened.
 */
function nextAccountNumber(existing: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const first = randomBytes(2).readUInt16BE(0).toString().padStart(5, "0").slice(-4);
    const second = randomBytes(2).readUInt16BE(0).toString().padStart(5, "0").slice(-4);
    const candidate = `MHZB-${first}-${second}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `MHZB-${Date.now().toString().slice(-4)}-${randomBytes(2).readUInt16BE(0).toString().padStart(5, "0").slice(-4)}`;
}

function fileOpenAccount(
  userId: string,
  input: { type: "Current" | "Deposit"; currency: Currency; openingAmount: number }
): Promise<LedgerAccount> {
  return locked(async () => {
    const all = await readAll();
    const ledger = all[userId] ?? { accounts: [], transactions: [], holdings: [] };
    const now = new Date().toISOString();
    const amount = round2(Math.max(0, input.openingAmount));

    const account: LedgerAccount = {
      id: randomUUID(),
      maskedNumber: nextAccountNumber(new Set(ledger.accounts.map((item) => item.maskedNumber))),
      name: input.type === "Current" ? "Private Current Account" : "Term Deposit",
      type: input.type,
      currency: input.currency,
      balance: amount,
      available: amount,
      openedOn: displayDate(now),
      occurredAt: now
    };

    const transactions = [...ledger.transactions];
    if (amount > 0) {
      transactions.push({
        id: randomUUID(),
        occurredAt: now,
        date: displayDate(now),
        description: "Opening deposit",
        type: "Deposit",
        account: account.maskedNumber,
        amount,
        currency: input.currency,
        status: "Settled"
      });
    }

    all[userId] = { accounts: [...ledger.accounts, account], transactions, holdings: ledger.holdings };
    await writeAll(all);
    return account;
  });
}

function fileRecordDeposit(
  userId: string,
  accountId: string,
  amount: number,
  reference: string
): Promise<LedgerTransaction> {
  return locked(async () => {
    const all = await readAll();
    const ledger = all[userId];
    if (!ledger) throw new Error("ACCOUNT_NOT_FOUND");

    const account = ledger.accounts.find((item) => item.id === accountId);
    if (!account) throw new Error("ACCOUNT_NOT_FOUND");

    const value = round2(amount);
    const now = new Date().toISOString();

    const transaction: LedgerTransaction = {
      id: randomUUID(),
      occurredAt: now,
      date: displayDate(now),
      description: reference.trim() || "Incoming transfer",
      type: value > 0 ? "Deposit" : "Withdrawal",
      account: account.maskedNumber,
      amount: value,
      currency: account.currency,
      status: "Settled"
    };

    all[userId] = {
      accounts: ledger.accounts.map((item) =>
        item.id === accountId
          ? {
              ...item,
              balance: round2(item.balance + value),
              available: round2(item.available + value)
            }
          : item
      ),
      transactions: [...ledger.transactions, transaction],
      holdings: ledger.holdings
    };

    await writeAll(all);
    return transaction;
  });
}

/**
 * Buy or sell a catalogue instrument.
 *
 * The trade is settled immediately against one cash account: the cash movement
 * is converted into the account's currency, while the position itself is kept
 * in the instrument's currency.
 */
function fileTrade(
  userId: string,
  input: { side: "Buy" | "Sell"; accountId: string; symbol: string; quantity: number }
): Promise<{ transaction: LedgerTransaction; holding: LedgerHolding | null }> {
  return locked(async () => {
    const all = await readAll();
    const ledger = all[userId];
    if (!ledger) throw new Error("ACCOUNT_NOT_FOUND");

    const account = ledger.accounts.find((item) => item.id === input.accountId);
    if (!account) throw new Error("ACCOUNT_NOT_FOUND");

    const instrument = instrumentBySymbol(input.symbol);
    if (!instrument) throw new Error("INSTRUMENT_NOT_FOUND");

    const quantity = round2(input.quantity);
    if (!(quantity > 0)) throw new Error("INVALID_QUANTITY");

    const gross = round2(quantity * instrument.price);
    const settlement = round2((gross * fxRates[instrument.currency]) / fxRates[account.currency]);

    const existing = ledger.holdings.find((item) => item.symbol === instrument.symbol) ?? null;
    const now = new Date().toISOString();

    let holdings: LedgerHolding[];
    let settlementAmount: number;

    if (input.side === "Buy") {
      if (settlement > account.available + 0.005) throw new Error("INSUFFICIENT_FUNDS");

      const heldQty = existing?.quantity ?? 0;
      const heldCost = (existing?.averageCost ?? 0) * heldQty;
      const nextQty = round2(heldQty + quantity);
      const nextAverage = round2((heldCost + gross) / nextQty);

      holdings = existing
        ? ledger.holdings.map((item) =>
            item.symbol === instrument.symbol ? { ...item, quantity: nextQty, averageCost: nextAverage } : item
          )
        : [...ledger.holdings, { symbol: instrument.symbol, quantity: nextQty, averageCost: nextAverage }];

      settlementAmount = -settlement;
    } else {
      if (!existing || existing.quantity + 0.005 < quantity) throw new Error("INSUFFICIENT_POSITION");

      const nextQty = round2(existing.quantity - quantity);
      holdings =
        nextQty > 0
          ? ledger.holdings.map((item) =>
              item.symbol === instrument.symbol ? { ...item, quantity: nextQty } : item
            )
          : ledger.holdings.filter((item) => item.symbol !== instrument.symbol);

      settlementAmount = settlement;
    }

    const transaction: LedgerTransaction = {
      id: randomUUID(),
      occurredAt: now,
      date: displayDate(now),
      description: `${input.side === "Buy" ? "Purchase" : "Sale"} — ${instrument.name}`,
      type: input.side,
      account: account.maskedNumber,
      amount: settlementAmount,
      currency: account.currency,
      status: "Settled"
    };

    all[userId] = {
      accounts: ledger.accounts.map((item) =>
        item.id === input.accountId
          ? {
              ...item,
              balance: round2(item.balance + settlementAmount),
              available: round2(item.available + settlementAmount)
            }
          : item
      ),
      transactions: [...ledger.transactions, transaction],
      holdings
    };

    await writeAll(all);
    return { transaction, holding: holdings.find((item) => item.symbol === instrument.symbol) ?? null };
  });
}

/**
 * Operator-driven credit (positive) or debit (negative).
 *
 * Unlike a client deposit this moves money on the client's behalf, so it is
 * booked as TRANSFER_IN / TRANSFER_OUT and refuses to take an account below
 * zero — a debit larger than the available balance is rejected instead of
 * silently creating a liability.
 */
function fileAdjustBalance(
  userId: string,
  accountId: string,
  amount: number,
  reference: string,
  idempotencyKey?: string
): Promise<LedgerTransaction> {
  // The file store has no postings; the key is accepted for API parity.
  void idempotencyKey;
  return locked(async () => {
    const all = await readAll();
    const ledger = all[userId];
    if (!ledger) throw new Error("ACCOUNT_NOT_FOUND");

    const account = ledger.accounts.find((item) => item.id === accountId);
    if (!account) throw new Error("ACCOUNT_NOT_FOUND");

    const value = round2(amount);
    if (!Number.isFinite(value) || value === 0) throw new Error("INVALID_AMOUNT");
    if (value < 0 && round2(account.available + value) < 0) throw new Error("INSUFFICIENT_FUNDS");

    const now = new Date().toISOString();
    const transaction: LedgerTransaction = {
      id: randomUUID(),
      occurredAt: now,
      date: displayDate(now),
      description: reference.trim() || (value > 0 ? "Cash deposit" : "Cash withdrawal"),
      type: "Deposit",
      account: account.maskedNumber,
      amount: value,
      currency: account.currency,
      status: "Settled"
    };

    all[userId] = {
      accounts: ledger.accounts.map((item) =>
        item.id === accountId
          ? {
              ...item,
              balance: round2(item.balance + value),
              available: round2(item.available + value)
            }
          : item
      ),
      transactions: [...ledger.transactions, transaction],
      holdings: ledger.holdings
    };

    await writeAll(all);
    return transaction;
  });
}

/**
 * Every client holds exactly one current account, opened for them at
 * registration. Callers use this instead of `openAccount` so the portal never
 * offers a second one.
 */
export type TransferResult = {
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; maskedNumber: string };
};

async function fileResolveRecipient(clientNumber: string) {
  const { listUsers } = await import("@/lib/auth/store");
  const users = await listUsers();
  const target = clientNumber.trim().toLowerCase();
  return users.find((user) => user.clientNumber.toLowerCase() === target) ?? null;
}

function fileEnsureClientAccount(userId: string): Promise<LedgerAccount> {
  return locked(async () => {
    const all = await readAll();
    const ledger = all[userId] ?? { accounts: [], transactions: [], holdings: [] };

    const existing = ledger.accounts.find((item) => item.type === "Current");
    if (existing) return existing;

    const now = new Date().toISOString();
    const account: LedgerAccount = {
      id: randomUUID(),
      maskedNumber: nextAccountNumber(new Set(ledger.accounts.map((item) => item.maskedNumber))),
      name: "Private Current Account",
      type: "Current",
      currency: "USD",
      balance: 0,
      available: 0,
      openedOn: displayDate(now),
      occurredAt: now
    };

    all[userId] = { accounts: [...ledger.accounts, account], transactions: ledger.transactions, holdings: ledger.holdings };
    await writeAll(all);
    return account;
  });
}

/**
 * Move money to another client's account, identified by their client number.
 *
 * Both sides are written in one mutex pass so the ledger never shows a debit
 * without its matching credit.
 */
function fileTransfer(
  userId: string,
  input: { fromAccountId: string; toClientNumber: string; amount: number; reference: string }
): Promise<TransferResult> {
  return locked(async () => {
    const all = await readAll();
    const source = all[userId];
    if (!source) throw new Error("ACCOUNT_NOT_FOUND");

    const from = source.accounts.find((item) => item.id === input.fromAccountId);
    if (!from) throw new Error("ACCOUNT_NOT_FOUND");

    const value = round2(input.amount);
    if (!(value > 0)) throw new Error("INVALID_AMOUNT");
    if (value > from.available + 0.005) throw new Error("INSUFFICIENT_FUNDS");

    const target = await fileResolveRecipient(input.toClientNumber);
    if (!target) throw new Error("RECIPIENT_NOT_FOUND");
    if (target.id === userId) throw new Error("SAME_ACCOUNT");

    const targetLedger = all[target.id];
    const to = primaryAccount(targetLedger);
    if (!to) throw new Error("RECIPIENT_NOT_FOUND");
    if (to.currency !== from.currency) throw new Error("CURRENCY_MISMATCH");

    const now = new Date().toISOString();
    const label = input.reference.trim();

    const outgoing: LedgerTransaction = {
      id: randomUUID(),
      occurredAt: now,
      date: displayDate(now),
      description: label || `Transfer to ${target.clientNumber}`,
      type: "Transfer",
      account: from.maskedNumber,
      amount: -value,
      currency: from.currency,
      status: "Settled"
    };

    const incoming: LedgerTransaction = {
      id: randomUUID(),
      occurredAt: now,
      date: displayDate(now),
      description: label || `Transfer from ${from.maskedNumber}`,
      type: "Transfer",
      account: to.maskedNumber,
      amount: value,
      currency: to.currency,
      status: "Settled"
    };

    all[userId] = {
      accounts: source.accounts.map((item) =>
        item.id === from.id
          ? { ...item, balance: round2(item.balance - value), available: round2(item.available - value) }
          : item
      ),
      transactions: [...source.transactions, outgoing],
      holdings: source.holdings
    };

    all[target.id] = {
      accounts: targetLedger.accounts.map((item) =>
        item.id === to.id
          ? { ...item, balance: round2(item.balance + value), available: round2(item.available + value) }
          : item
      ),
      transactions: [...targetLedger.transactions, incoming],
      holdings: targetLedger.holdings
    };

    await writeAll(all);
    return { transaction: outgoing, recipient: { clientNumber: target.clientNumber, maskedNumber: to.maskedNumber } };
  });
}

/**
 * Resolve the recipient account before a hold is placed, so the client sees a
 * missing recipient or currency mismatch immediately rather than at approval.
 */
async function fileResolveTransferRecipient(userId: string, toClientNumber: string) {
  const target = await fileResolveRecipient(toClientNumber);
  if (!target) throw new Error("RECIPIENT_NOT_FOUND");
  if (target.id === userId) throw new Error("SAME_ACCOUNT");
  const all = await readAll();
  const account = primaryAccount(all[target.id]);
  if (!account) throw new Error("RECIPIENT_NOT_FOUND");
  return {
    clientNumber: target.clientNumber,
    clientName: target.displayName,
    maskedNumber: account.maskedNumber,
    currency: account.currency
  };
}

/** Place a hold: available falls, balance does not move until approval. */
function fileHoldTransfer(
  userId: string,
  input: { accountId: string; toClientNumber: string; amount: number; reference: string }
): Promise<{
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; clientName: string; maskedNumber: string; currency: string };
}> {
  return locked(async () => {
    const all = await readAll();
    const ledger = all[userId];
    if (!ledger) throw new Error("ACCOUNT_NOT_FOUND");

    const account = ledger.accounts.find((item) => item.id === input.accountId);
    if (!account) throw new Error("ACCOUNT_NOT_FOUND");

    const value = round2(input.amount);
    if (!(value > 0)) throw new Error("INVALID_AMOUNT");
    if (value > account.available + 0.005) throw new Error("INSUFFICIENT_FUNDS");

    const recipient = await fileResolveTransferRecipient(userId, input.toClientNumber);
    if (recipient.currency !== account.currency) throw new Error("CURRENCY_MISMATCH");

    const now = new Date().toISOString();
    const label = input.reference.trim();
    const transaction: LedgerTransaction = {
      id: randomUUID(),
      occurredAt: now,
      date: displayDate(now),
      description: label || `Transfer to ${recipient.clientNumber} — awaiting approval`,
      type: "Transfer",
      account: account.maskedNumber,
      amount: -value,
      currency: account.currency,
      status: "Pending"
    };

    all[userId] = {
      accounts: ledger.accounts.map((item) =>
        item.id === account.id
          ? { ...item, available: round2(item.available - value) }
          : item
      ),
      transactions: [...ledger.transactions, transaction],
      holdings: ledger.holdings
    };
    await writeAll(all);
    return { transaction, recipient };
  });
}

/** Approval: settle the held amount and credit the recipient. */
function fileSettleTransfer(
  userId: string,
  transactionId: string,
  toClientNumber: string
): Promise<{
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; maskedNumber: string };
}> {
  return locked(async () => {
    const all = await readAll();
    const source = all[userId];
    if (!source) throw new Error("ACCOUNT_NOT_FOUND");

    const tx = source.transactions.find((item) => item.id === transactionId);
    if (!tx || tx.status !== "Pending" || tx.amount >= 0) throw new Error("TRANSFER_NOT_PENDING");

    const from = source.accounts.find((item) => item.maskedNumber === tx.account);
    if (!from) throw new Error("ACCOUNT_NOT_FOUND");

    const recipient = await fileResolveTransferRecipient(userId, toClientNumber);
    if (recipient.currency !== from.currency) throw new Error("CURRENCY_MISMATCH");

    const target = await fileResolveRecipient(toClientNumber);
    if (!target) throw new Error("RECIPIENT_NOT_FOUND");
    const targetLedger = all[target.id];
    if (!targetLedger) throw new Error("RECIPIENT_NOT_FOUND");
    const to = targetLedger.accounts.find((item) => item.maskedNumber === recipient.maskedNumber);
    if (!to) throw new Error("RECIPIENT_NOT_FOUND");

    const value = Math.abs(tx.amount);
    const now = new Date().toISOString();

    all[userId] = {
      accounts: source.accounts.map((item) =>
        item.id === from.id ? { ...item, balance: round2(item.balance - value) } : item
      ),
      transactions: source.transactions.map((item) =>
        item.id === tx.id ? { ...item, status: "Settled", occurredAt: now, date: displayDate(now) } : item
      ),
      holdings: source.holdings
    };

    all[target.id] = {
      accounts: targetLedger.accounts.map((item) =>
        item.id === to.id
          ? {
              ...item,
              balance: round2(item.balance + value),
              available: round2(item.available + value)
            }
          : item
      ),
      transactions: [
        ...targetLedger.transactions,
        {
          id: randomUUID(),
          occurredAt: now,
          date: displayDate(now),
          description: tx.description.replace(" — awaiting approval", "") || `Transfer from ${from.maskedNumber}`,
          type: "Transfer",
          account: to.maskedNumber,
          amount: value,
          currency: to.currency,
          status: "Settled"
        }
      ],
      holdings: targetLedger.holdings
    };

    await writeAll(all);
    return {
      transaction: { ...tx, status: "Settled", occurredAt: now, date: displayDate(now) },
      recipient: { clientNumber: target.clientNumber, maskedNumber: to.maskedNumber }
    };
  });
}

/** Rejection: release the hold without moving the balance. */
function fileReleaseTransfer(userId: string, transactionId: string): Promise<LedgerTransaction> {
  return locked(async () => {
    const all = await readAll();
    const source = all[userId];
    if (!source) throw new Error("ACCOUNT_NOT_FOUND");

    const tx = source.transactions.find((item) => item.id === transactionId);
    if (!tx || tx.status !== "Pending" || tx.amount >= 0) throw new Error("TRANSFER_NOT_PENDING");

    const account = source.accounts.find((item) => item.maskedNumber === tx.account);
    if (!account) throw new Error("ACCOUNT_NOT_FOUND");

    const value = Math.abs(tx.amount);
    const now = new Date().toISOString();

    all[userId] = {
      accounts: source.accounts.map((item) =>
        item.id === account.id
          ? { ...item, available: round2(item.available + value) }
          : item
      ),
      transactions: source.transactions.map((item) =>
        item.id === tx.id ? { ...item, status: "Cancelled", occurredAt: now, date: displayDate(now) } : item
      ),
      holdings: source.holdings
    };
    await writeAll(all);
    return { ...tx, status: "Cancelled", occurredAt: now, date: displayDate(now) };
  });
}

// ---------------------------------------------------------------------------
// Backend selection
//
// JSON files under `.data/` until a real DATABASE_URL is configured; then every
// call is served from PostgreSQL inside a database transaction.
// ---------------------------------------------------------------------------

function databaseEnabled(): boolean {
  const url = process.env.DATABASE_URL || process.env.DIRECT_URL || "";
  return /^postgres(ql)?:\/\//.test(url) && !url.includes("placeholder");
}

const dbStore = () => import("./store-db");

export async function getLedger(userId: string): Promise<Ledger> {
  if (databaseEnabled()) return (await dbStore()).getLedger(userId);
  return fileGetLedger(userId);
}

export async function openAccount(
  userId: string,
  input: { type: "Current" | "Deposit"; currency: Currency; openingAmount: number }
): Promise<LedgerAccount> {
  if (databaseEnabled()) return (await dbStore()).openAccount(userId, input);
  return fileOpenAccount(userId, input);
}

export async function recordDeposit(
  userId: string,
  accountId: string,
  amount: number,
  reference: string
): Promise<LedgerTransaction> {
  if (databaseEnabled()) return (await dbStore()).recordDeposit(userId, accountId, amount, reference);
  return fileRecordDeposit(userId, accountId, amount, reference);
}

export async function trade(
  userId: string,
  input: { side: "Buy" | "Sell"; accountId: string; symbol: string; quantity: number }
): Promise<{ transaction: LedgerTransaction; holding: LedgerHolding | null }> {
  if (databaseEnabled()) return (await dbStore()).trade(userId, input);
  return fileTrade(userId, input);
}

export async function adjustBalance(
  userId: string,
  accountId: string,
  amount: number,
  reference: string,
  idempotencyKey?: string
): Promise<LedgerTransaction> {
  if (databaseEnabled()) return (await dbStore()).adjustBalance(userId, accountId, amount, reference, idempotencyKey);
  return fileAdjustBalance(userId, accountId, amount, reference, idempotencyKey);
}

export async function ensureClientAccount(userId: string): Promise<LedgerAccount> {
  if (databaseEnabled()) return (await dbStore()).ensureClientAccount(userId);
  return fileEnsureClientAccount(userId);
}

export async function transfer(
  userId: string,
  input: { fromAccountId: string; toClientNumber: string; amount: number; reference: string }
): Promise<TransferResult> {
  if (databaseEnabled()) return (await dbStore()).transfer(userId, input);
  return fileTransfer(userId, input);
}

export type TransferHoldResult = {
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; clientName: string; maskedNumber: string; currency: string };
};

export type TransferSettlement = {
  transaction: LedgerTransaction;
  recipient: { clientNumber: string; maskedNumber: string };
};

/** Place a hold for a transfer that is waiting for operator approval. */
export async function holdTransfer(
  userId: string,
  input: { accountId: string; toClientNumber: string; amount: number; reference: string }
): Promise<TransferHoldResult> {
  if (databaseEnabled()) return (await dbStore()).holdTransfer(userId, input);
  return fileHoldTransfer(userId, input);
}

/** Settle an approved hold and credit the recipient. */
export async function settleTransfer(
  userId: string,
  transactionId: string,
  toClientNumber: string
): Promise<TransferSettlement> {
  if (databaseEnabled()) return (await dbStore()).settleTransfer(userId, transactionId, toClientNumber);
  return fileSettleTransfer(userId, transactionId, toClientNumber);
}

/** Release a rejected hold without moving the balance. */
export async function releaseTransfer(
  userId: string,
  transactionId: string
): Promise<LedgerTransaction> {
  if (databaseEnabled()) return (await dbStore()).releaseTransfer(userId, transactionId);
  return fileReleaseTransfer(userId, transactionId);
}
