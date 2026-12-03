import { beforeEach, describe, expect, it, vi } from "vitest";
import { decryptSecret, encryptSecret } from "./secret-box";

const SECRET = "unit-test-secret-0123456789abcdef0123456789";

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", SECRET);
});

describe("encryptSecret", () => {
  it("round-trips a TOTP seed", () => {
    const seed = "JBSWY3DPEHPK3PXP";
    const ciphertext = encryptSecret(seed);
    expect(ciphertext).not.toContain(seed);
    expect(ciphertext.startsWith("v1.")).toBe(true);
    expect(decryptSecret(ciphertext)).toBe(seed);
  });

  it("uses a fresh IV per encryption", () => {
    expect(encryptSecret("seed")).not.toBe(encryptSecret("seed"));
  });

  it("rejects a modified ciphertext instead of returning a wrong seed", () => {
    const ciphertext = encryptSecret("seed");
    const parts = ciphertext.split(".");
    const tampered = `${parts[0]}.${parts[1]}.${parts[2]}.${parts[3].slice(0, -2)}AA`;
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("fails to decrypt with a different key", () => {
    const ciphertext = encryptSecret("seed");
    vi.stubEnv("AUTH_SECRET", "another-secret-0123456789abcdef0123456789");
    expect(() => decryptSecret(ciphertext)).toThrow();
  });

  it("rejects an unknown format", () => {
    expect(() => decryptSecret("v2.a.b.c")).toThrowError("MFA_SECRET_INVALID");
    expect(() => decryptSecret("not-a-ciphertext")).toThrowError("MFA_SECRET_INVALID");
  });
});
