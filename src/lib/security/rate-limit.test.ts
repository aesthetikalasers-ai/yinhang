import { beforeEach, describe, expect, it } from "vitest";
import { rateLimit, resetRateLimits } from "./rate-limit";

beforeEach(() => resetRateLimits());

describe("rateLimit", () => {
  it("allows requests up to the limit and blocks the next one", () => {
    const now = 1_000_000;
    expect(rateLimit("k", 2, 60_000, now).ok).toBe(true);
    expect(rateLimit("k", 2, 60_000, now).ok).toBe(true);

    const blocked = rateLimit("k", 2, 60_000, now);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterMs).toBe(60_000);
  });

  it("resets once the window has elapsed", () => {
    const now = 1_000_000;
    rateLimit("k", 1, 1_000, now);
    expect(rateLimit("k", 1, 1_000, now + 999).ok).toBe(false);
    expect(rateLimit("k", 1, 1_000, now + 1_000).ok).toBe(true);
  });

  it("keeps separate buckets per key", () => {
    const now = 1_000_000;
    rateLimit("a", 1, 60_000, now);
    expect(rateLimit("a", 1, 60_000, now).ok).toBe(false);
    expect(rateLimit("b", 1, 60_000, now).ok).toBe(true);
  });
});
