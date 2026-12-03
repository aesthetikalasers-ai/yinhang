import { describe, expect, it } from "vitest";
import { generateAuthToken, hashAuthToken, isAuthTokenUsable } from "./auth-token-utils";

describe("auth token helpers", () => {
  it("generates a high-entropy token", () => {
    const first = generateAuthToken();
    const second = generateAuthToken();
    expect(first).not.toBe(second);
    // 32 bytes base64url -> 43 characters.
    expect(first).toHaveLength(43);
    expect(first).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("hashes deterministically without keeping the raw token", () => {
    const raw = generateAuthToken();
    const hash = hashAuthToken(raw);
    expect(hash).toBe(hashAuthToken(raw));
    expect(hash).toHaveLength(64);
    expect(hash).not.toContain(raw);
  });

  it("treats an unused, unexpired token as usable", () => {
    const now = Date.now();
    expect(
      isAuthTokenUsable({ consumedAt: null, expiresAt: new Date(now + 60_000).toISOString() }, now)
    ).toBe(true);
  });

  it("rejects a consumed token", () => {
    const now = Date.now();
    expect(
      isAuthTokenUsable(
        { consumedAt: new Date().toISOString(), expiresAt: new Date(now + 60_000).toISOString() },
        now
      )
    ).toBe(false);
  });

  it("rejects an expired token, including at the boundary", () => {
    const now = Date.now();
    expect(
      isAuthTokenUsable({ consumedAt: null, expiresAt: new Date(now - 1).toISOString() }, now)
    ).toBe(false);
    expect(
      isAuthTokenUsable({ consumedAt: null, expiresAt: new Date(now).toISOString() }, now)
    ).toBe(false);
  });

  it("rejects an unparseable expiry instead of allowing it", () => {
    expect(isAuthTokenUsable({ consumedAt: null, expiresAt: "nope" })).toBe(false);
  });
});
