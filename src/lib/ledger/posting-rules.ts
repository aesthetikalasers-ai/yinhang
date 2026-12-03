/**
 * Pure posting rules.
 *
 * Kept free of Prisma so the accounting invariants can be unit tested without a
 * database: the caller builds the movement, these functions decide whether it is
 * a valid, balanced entry.
 */

export type PostingDirection = "DEBIT" | "CREDIT";

export type PostingInput = {
  /** Client account leg. Exactly one of `accountId` / `systemAccount` is set. */
  accountId?: string;
  /** Internal leg (cash clearing, securities clearing, adjustments). */
  systemAccount?: string;
  direction: PostingDirection;
  amount: number;
  currency: string;
};

export type NormalisedPosting = PostingInput & { amount: number };

/** Named internal accounts used by the posting layer. */
export const SYSTEM_ACCOUNTS = {
  opening: "OPENING_BALANCE",
  cash: "CASH_CLEARING",
  securities: "SECURITIES_CLEARING",
  adjustments: "ADJUSTMENTS"
} as const;

export const cents = (value: number): number => Math.round(value * 100);

/**
 * Rounds each leg to cents and enforces the structural rules:
 * at least two legs, a positive amount, and exactly one target per leg.
 */
export function normalisePostings(postings: PostingInput[]): NormalisedPosting[] {
  if (!Array.isArray(postings) || postings.length < 2) throw new Error("ENTRY_INCOMPLETE");

  return postings.map((posting) => {
    const amount = Math.round(posting.amount * 100) / 100;
    if (!Number.isFinite(amount) || !(amount > 0)) throw new Error("ENTRY_INVALID_AMOUNT");
    if (Boolean(posting.accountId) === Boolean(posting.systemAccount)) {
      throw new Error("ENTRY_INVALID_LEG");
    }
    if (!posting.currency || posting.currency.length !== 3) throw new Error("ENTRY_INVALID_CURRENCY");
    return { ...posting, amount };
  });
}

export function postingTotals(postings: NormalisedPosting[]): { debit: number; credit: number } {
  return postings.reduce(
    (totals, posting) => {
      const value = cents(posting.amount);
      if (posting.direction === "DEBIT") totals.debit += value;
      else totals.credit += value;
      return totals;
    },
    { debit: 0, credit: 0 }
  );
}

/**
 * Returns the normalised legs, or throws when the entry is not balanced.
 * The comparison is in integer cents, so 0.1 + 0.2 equals 0.3 exactly.
 */
export function assertBalanced(postings: PostingInput[]): NormalisedPosting[] {
  const normalised = normalisePostings(postings);
  const { debit, credit } = postingTotals(normalised);
  if (debit === 0 || debit !== credit) throw new Error("ENTRY_NOT_BALANCED");
  return normalised;
}
