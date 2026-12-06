import { beforeEach, describe, expect, it } from "vitest";
import { resetMemoryBuckets } from "@/lib/security/rate-limit";
import { clearSignInFailures, openSignIn, recordSignInFailure } from "./login-guard";

beforeEach(() => resetMemoryBuckets());

describe("openSignIn", () => {
  it("allows a first attempt", async () => {
    expect(await openSignIn("client", "hash-1", "client@example.com")).toEqual({ ok: true });
  });

  it("locks the account after five wrong passwords", async () => {
    const address = "hash-1";
    const email = "client@example.com";

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await openSignIn("client", address, email)).ok).toBe(true);
      await recordSignInFailure("client", address, email);
    }

    const locked = await openSignIn("client", address, email);
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.retryAfterMs).toBeGreaterThan(0);
  });

  it("does not lock a different account behind the same address", async () => {
    const address = "hash-2";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await recordSignInFailure("client", address, "locked@example.com");
    }

    expect((await openSignIn("client", address, "other@example.com")).ok).toBe(true);
  });

  it("counts failures across accounts from one address", async () => {
    const address = "hash-3";
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await recordSignInFailure("client", address, `spray-${attempt}@example.com`);
    }

    expect((await openSignIn("client", address, "fresh@example.com")).ok).toBe(false);
  });

  it("blocks the sixty-first attempt from one address", async () => {
    const address = "hash-4";
    for (let attempt = 0; attempt < 60; attempt += 1) {
      expect((await openSignIn("client", address, `client-${attempt}@example.com`)).ok).toBe(true);
    }

    expect((await openSignIn("client", address, "client-60@example.com")).ok).toBe(false);
  });
});

describe("clearSignInFailures", () => {
  it("lets a verified sign-in start from a clean budget", async () => {
    const address = "hash-5";
    const email = "client@example.com";

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await recordSignInFailure("client", address, email);
    }
    expect((await openSignIn("client", address, email)).ok).toBe(false);

    await clearSignInFailures("client", email);

    expect((await openSignIn("client", address, email)).ok).toBe(true);
  });
});

describe("scope isolation", () => {
  it("keeps client and operator budgets apart", async () => {
    const address = "hash-6";
    const email = "ops@example.com";

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await recordSignInFailure("client", address, email);
    }
    expect((await openSignIn("client", address, email)).ok).toBe(false);

    expect((await openSignIn("operator", address, email)).ok).toBe(true);
  });

  it("locks the operator console after five failures too", async () => {
    const address = "hash-7";
    const email = "ops@example.com";

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await openSignIn("operator", address, email)).ok).toBe(true);
      await recordSignInFailure("operator", address, email);
    }

    expect((await openSignIn("operator", address, email)).ok).toBe(false);
  });
});
