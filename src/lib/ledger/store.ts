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
import type { Currency } from "@/lib/client-data";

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
  type: "Deposit" | "Transfer" | "Fee";
  account: string;
  amount: number;
  currency: Currency;
  status: "Settled" | "Pending" | "Cancelled";
};

export type Ledger = {
  accounts: LedgerAccount[];
  transactions: LedgerTransaction[];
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

export async function getLedger(userId: string): Promise<Ledger> {
  const all = await readAll();
  return all[userId] ?? { accounts: [], transactions: [] };
}

function nextMaskedNumber(existing: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const digits = randomBytes(2).readUInt16BE(0).toString().padStart(5, "0").slice(-4);
    const candidate = `•••• ${digits}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `•••• ${Date.now().toString().slice(-4)}`;
}

export function openAccount(
  userId: string,
  input: { type: "Current" | "Deposit"; currency: Currency; openingAmount: number }
): Promise<LedgerAccount> {
  return locked(async () => {
    const all = await readAll();
    const ledger = all[userId] ?? { accounts: [], transactions: [] };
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

    all[userId] = { accounts: [...ledger.accounts, account], transactions };
    await writeAll(all);
    return account;
  });
}

export function recordDeposit(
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
      transactions: [...ledger.transactions, transaction]
    };

    await writeAll(all);
    return transaction;
  });
}
