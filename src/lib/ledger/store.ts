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
import { instrumentBySymbol } from "./instruments";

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
  type: "Deposit" | "Transfer" | "Fee" | "Buy" | "Sell";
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

const DATA_DIR = path.join(process.cwd(), ".data");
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

const round2 = (value: number) => Math.round(value * 100) / 100;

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

function nextMaskedNumber(existing: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const digits = randomBytes(2).readUInt16BE(0).toString().padStart(5, "0").slice(-4);
    const candidate = `•••• ${digits}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `•••• ${Date.now().toString().slice(-4)}`;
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
      maskedNumber: nextMaskedNumber(new Set(ledger.accounts.map((item) => item.maskedNumber))),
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
  reference: string
): Promise<LedgerTransaction> {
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
      description: reference.trim() || (value > 0 ? "Operator credit" : "Operator debit"),
      type: "Transfer",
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

// ---------------------------------------------------------------------------
// Backend selection
//
// JSON files under `.data/` until a real DATABASE_URL is configured; then every
// call is served from PostgreSQL inside a database transaction.
// ---------------------------------------------------------------------------

function databaseEnabled(): boolean {
  const url = process.env.DATABASE_URL ?? "";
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
  reference: string
): Promise<LedgerTransaction> {
  if (databaseEnabled()) return (await dbStore()).adjustBalance(userId, accountId, amount, reference);
  return fileAdjustBalance(userId, accountId, amount, reference);
}
