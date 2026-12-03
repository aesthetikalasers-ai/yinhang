import { describe, expect, it } from "vitest";
import { hashAddress, hashTokenId, isSessionActive, type SessionRecord } from "./session-utils";

const record = (overrides: Partial<SessionRecord> = {}): SessionRecord => ({
  id: "session-1",
  subjectId: "user-1",
  subjectType: "client",
  jtiHash: hashTokenId("token-1"),
  userAgent: "Mozilla/5.0",
  ipHash: null,
  createdAt: new Date().toISOString(),
  lastSeenAt: null,
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
  revokedAt: null,
  ...overrides
});

describe("hashTokenId", () => {
  it("is deterministic and does not contain the token id", () => {
    const hash = hashTokenId("token-1");
    expect(hash).toBe(hashTokenId("token-1"));
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain("token-1");
  });

  it("produces a different hash for a different token", () => {
    expect(hashTokenId("token-1")).not.toBe(hashTokenId("token-2"));
  });
});

describe("hashAddress", () => {
  it("returns null when there is no address", () => {
    expect(hashAddress(null)).toBeNull();
    expect(hashAddress(undefined)).toBeNull();
    expect(hashAddress("")).toBeNull();
  });

  it("hashes the address without storing it", () => {
    const hash = hashAddress("203.0.113.7");
    expect(hash).toHaveLength(64);
    expect(hash).toBe(hashAddress("203.0.113.7"));
    expect(hash).not.toContain("203.0.113.7");
  });
});

describe("isSessionActive", () => {
  it("accepts a live, unrevoked session", () => {
    expect(isSessionActive(record())).toBe(true);
  });

  it("rejects a revoked session", () => {
    expect(isSessionActive(record({ revokedAt: new Date().toISOString() }))).toBe(false);
  });

  it("rejects an expired session", () => {
    expect(isSessionActive(record({ expiresAt: new Date(Date.now() - 1).toISOString() }))).toBe(false);
  });

  it("treats the expiry instant as expired", () => {
    const now = Date.now();
    expect(isSessionActive(record({ expiresAt: new Date(now).toISOString() }), now)).toBe(false);
  });

  it("rejects an unparseable expiry instead of allowing it", () => {
    expect(isSessionActive(record({ expiresAt: "not-a-date" }))).toBe(false);
  });
});
