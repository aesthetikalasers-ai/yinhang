import { randomUUID } from "node:crypto";
import type { LedgerEntryKind } from "@prisma/client";
import { prisma } from "@/lib/db";
import { assertBalanced, SYSTEM_ACCOUNTS, type PostingInput } from "./posting-rules";

/**
 * Balanced journal entries.
 *
 * Sign convention, from the client account's point of view:
 *   DEBIT  increases the balance (money in)
 *   CREDIT decreases the balance (money out)
 *
 * A leg points at either a client `accountId` or a `systemAccount` (cash
 * clearing, securities clearing, adjustments), so an instruction that touches
 * the outside world still has two sides. The rules themselves live in
 * `posting-rules.ts` (no Prisma import) so they can be unit tested directly.
 */

type Tx = Omit<
  typeof prisma,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>;

export type PostEntryInput = {
  kind: LedgerEntryKind;
  description: string;
  postings: PostingInput[];
  occurredAt?: Date;
  recordedById?: string | null;
  /** Unique per operation; a retry cannot post the same movement twice. */
  idempotencyKey?: string;
};

function reference(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `LE-${stamp}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

export async function postEntry(tx: Tx, input: PostEntryInput): Promise<string> {
  const postings = assertBalanced(input.postings);

  const entry = await tx.appLedgerEntry.create({
    data: {
      reference: reference(),
      kind: input.kind,
      description: input.description.slice(0, 200),
      idempotencyKey: input.idempotencyKey ?? null,
      recordedById: input.recordedById ?? null,
      occurredAt: input.occurredAt ?? new Date()
    },
    select: { id: true }
  });

  await tx.appPosting.createMany({
    data: postings.map((posting) => ({
      entryId: entry.id,
      accountId: posting.accountId ?? null,
      systemAccount: posting.systemAccount ?? null,
      direction: posting.direction,
      amount: posting.amount,
      currency: posting.currency
    }))
  });

  return entry.id;
}

export { SYSTEM_ACCOUNTS };
export type { PostingInput };

