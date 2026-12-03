import { describe, expect, it } from "vitest";
import {
  assertBalanced,
  normalisePostings,
  postingTotals,
  SYSTEM_ACCOUNTS,
  type PostingInput
} from "./posting-rules";

const leg = (overrides: Partial<PostingInput>): PostingInput => ({
  accountId: "acct-1",
  direction: "DEBIT",
  amount: 100,
  currency: "USD",
  ...overrides
});

const pair = (amount = 100): PostingInput[] => [
  leg({ accountId: "acct-1", direction: "DEBIT", amount }),
  leg({ accountId: "acct-2", direction: "CREDIT", amount })
];

describe("normalisePostings", () => {
  it("rounds every leg to cents", () => {
    const [debit, credit] = normalisePostings([leg({ amount: 10.006 }), leg({ amount: 10.006, direction: "CREDIT", accountId: "acct-2" })]);
    expect(debit.amount).toBe(10.01);
    expect(credit.amount).toBe(10.01);
  });

  it("rejects an entry with fewer than two legs", () => {
    expect(() => normalisePostings([leg({})])).toThrowError("ENTRY_INCOMPLETE");
    expect(() => normalisePostings([])).toThrowError("ENTRY_INCOMPLETE");
  });

  it("rejects zero and negative amounts", () => {
    expect(() => normalisePostings([leg({ amount: 0 }), leg({ amount: 0, direction: "CREDIT" })])).toThrowError(
      "ENTRY_INVALID_AMOUNT"
    );
    expect(() => normalisePostings([leg({ amount: -1 }), leg({ amount: 1, direction: "CREDIT" })])).toThrowError(
      "ENTRY_INVALID_AMOUNT"
    );
  });

  it("requires exactly one target per leg", () => {
    expect(() =>
      normalisePostings([leg({ systemAccount: SYSTEM_ACCOUNTS.cash }), leg({ direction: "CREDIT" })])
    ).toThrowError("ENTRY_INVALID_LEG");

    expect(() =>
      normalisePostings([leg({ accountId: undefined }), leg({ direction: "CREDIT" })])
    ).toThrowError("ENTRY_INVALID_LEG");
  });

  it("requires an ISO currency code", () => {
    expect(() => normalisePostings([leg({ currency: "US" }), leg({ direction: "CREDIT" })])).toThrowError(
      "ENTRY_INVALID_CURRENCY"
    );
  });
});

describe("assertBalanced", () => {
  it("accepts a two-legged transfer", () => {
    const postings = assertBalanced(pair(250));
    expect(postingTotals(postings)).toEqual({ debit: 25000, credit: 25000 });
  });

  it("treats 0.1 + 0.2 as equal to 0.3 in cents", () => {
    const postings = assertBalanced([
      leg({ amount: 0.1 }),
      leg({ amount: 0.2, accountId: "acct-2" }),
      leg({ amount: 0.3, direction: "CREDIT", accountId: "acct-3" })
    ]);
    expect(postingTotals(postings)).toEqual({ debit: 30, credit: 30 });
  });

  it("rejects an unbalanced entry", () => {
    expect(() =>
      assertBalanced([
        leg({ amount: 100 }),
        leg({ amount: 99.99, direction: "CREDIT", accountId: "acct-2" })
      ])
    ).toThrowError("ENTRY_NOT_BALANCED");
  });

  it("rejects an entry whose two sides are both zero after rounding", () => {
    expect(() =>
      assertBalanced([
        leg({ amount: 0.001 }),
        leg({ amount: 0.001, direction: "CREDIT", accountId: "acct-2" })
      ])
    ).toThrowError("ENTRY_INVALID_AMOUNT");
  });

  it("supports a system leg for movements that touch the outside world", () => {
    const postings = assertBalanced([
      leg({ accountId: "acct-1", direction: "DEBIT", amount: 500 }),
      leg({ accountId: undefined, systemAccount: SYSTEM_ACCOUNTS.cash, direction: "CREDIT", amount: 500 })
    ]);
    expect(postings).toHaveLength(2);
    expect(postings[1].systemAccount).toBe("CASH_CLEARING");
  });
});
