import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import {
  peekRateLimit,
  pruneRateLimits,
  rateLimit,
  resetMemoryBuckets,
  resetRateLimit
} from "./rate-limit";

/**
 * The shared backend is the part a unit test cannot reach: the in-process Map
 * is covered in `rate-limit.test.ts`. These cases write to a real database
 * (`npm run test:db`, which also runs in CI) and use unique keys so a stale row
 * from an aborted run cannot influence them.
 */
const databaseUrl = process.env.DATABASE_URL ?? "";
const configured =
  Boolean(process.env.TEST_DATABASE_URL) &&
  /^postgres(ql)?:\/\//.test(databaseUrl) &&
  !databaseUrl.includes("placeholder");

const suite = configured ? describe : describe.skip;

suite("rate limits shared through PostgreSQL", () => {
  const keys: string[] = [];

  function freshKey(): string {
    const key = `probe:${randomUUID()}`;
    keys.push(key);
    return key;
  }

  afterEach(async () => {
    for (const key of keys.splice(0)) await resetRateLimit(key);
    resetMemoryBuckets();
  });

  it("shares one counter between instances", async () => {
    const key = freshKey();
    const now = Date.now();

    expect((await rateLimit(key, 2, 60_000, now)).ok).toBe(true);
    expect((await rateLimit(key, 2, 60_000, now)).ok).toBe(true);

    // A second instance starts with an empty map; the database remembers.
    resetMemoryBuckets();
    expect((await rateLimit(key, 2, 60_000, now)).ok).toBe(false);
  });

  it("peeks without consuming and resets one key", async () => {
    const key = freshKey();
    const now = Date.now();

    await rateLimit(key, 1, 60_000, now);
    await rateLimit(key, 1, 60_000, now);
    expect((await peekRateLimit(key, 1, now)).ok).toBe(false);

    await resetRateLimit(key);
    resetMemoryBuckets();
    expect((await peekRateLimit(key, 1, now)).ok).toBe(true);
    expect((await rateLimit(key, 1, 60_000, now)).ok).toBe(true);
  });

  it("reopens the window once it has elapsed", async () => {
    const key = freshKey();
    const now = Date.now();

    await rateLimit(key, 1, 1_000, now);
    expect((await rateLimit(key, 1, 1_000, now + 999)).ok).toBe(false);
    expect((await rateLimit(key, 1, 1_000, now + 1_000)).ok).toBe(true);
  });

  it("deletes expired windows from the table", async () => {
    const key = freshKey();
    const now = Date.now();
    await rateLimit(key, 5, 1_000, now);

    expect(await pruneRateLimits(now + 60_000)).toBeGreaterThanOrEqual(1);

    resetMemoryBuckets();
    expect((await peekRateLimit(key, 0, now + 60_000)).ok).toBe(true);
  });
});
