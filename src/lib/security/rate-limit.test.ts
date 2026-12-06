import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  peekRateLimit,
  pruneRateLimits,
  rateLimit,
  resetMemoryBuckets,
  resetRateLimit
} from "./rate-limit";

beforeEach(() => resetMemoryBuckets());
afterEach(() => resetMemoryBuckets());

describe("rateLimit", () => {
  it("allows requests up to the limit and blocks the next one", async () => {
    const now = 1_000_000;
    expect((await rateLimit("k", 2, 60_000, now)).ok).toBe(true);
    expect((await rateLimit("k", 2, 60_000, now)).ok).toBe(true);

    const blocked = await rateLimit("k", 2, 60_000, now);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterMs).toBe(60_000);
  });

  it("resets once the window has elapsed", async () => {
    const now = 1_000_000;
    await rateLimit("k", 1, 1_000, now);
    expect((await rateLimit("k", 1, 1_000, now + 999)).ok).toBe(false);
    expect((await rateLimit("k", 1, 1_000, now + 1_000)).ok).toBe(true);
  });

  it("keeps separate buckets per key", async () => {
    const now = 1_000_000;
    await rateLimit("a", 1, 60_000, now);
    expect((await rateLimit("a", 1, 60_000, now)).ok).toBe(false);
    expect((await rateLimit("b", 1, 60_000, now)).ok).toBe(true);
  });
});

describe("peekRateLimit", () => {
  it("reads a counter without consuming budget", async () => {
    const now = 1_000_000;
    await rateLimit("p", 2, 60_000, now);

    expect((await peekRateLimit("p", 2, now)).ok).toBe(true);
    expect((await peekRateLimit("p", 2, now)).ok).toBe(true);
    expect((await peekRateLimit("p", 2, now)).ok).toBe(true);

    await rateLimit("p", 2, 60_000, now);
    await rateLimit("p", 2, 60_000, now);
    expect((await peekRateLimit("p", 2, now)).ok).toBe(false);
  });

  it("reports a missing counter as allowed", async () => {
    expect((await peekRateLimit("absent", 1, 1_000_000)).ok).toBe(true);
  });
});

describe("resetRateLimit", () => {
  it("clears one key and leaves the others", async () => {
    const now = 1_000_000;
    await rateLimit("a", 1, 60_000, now);
    await rateLimit("b", 1, 60_000, now);

    await resetRateLimit("a");

    expect((await rateLimit("a", 1, 60_000, now)).ok).toBe(true);
    expect((await rateLimit("b", 1, 60_000, now)).ok).toBe(false);
  });
});

describe("pruneRateLimits", () => {
  it("drops expired windows so they stop counting", async () => {
    const now = 1_000_000;
    await rateLimit("old", 1, 1_000, now);
    await rateLimit("new", 1, 60_000, now);
    await rateLimit("new", 1, 60_000, now);

    await pruneRateLimits(now + 1_000);

    expect((await peekRateLimit("old", 1, now + 1_000)).ok).toBe(true);
    expect((await peekRateLimit("new", 1, now + 1_000)).ok).toBe(false);
  });
});
