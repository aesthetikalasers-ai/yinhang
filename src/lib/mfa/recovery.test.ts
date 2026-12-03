import { describe, expect, it } from "vitest";
import { generateRecoveryCodes, hashRecoveryCode, normalizeRecoveryCode } from "./recovery";

describe("recovery codes", () => {
  it("generates ten unique, formatted codes", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const code of codes) {
      expect(code).toMatch(/^[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}$/);
    }
  });

  it("normalises typed input", () => {
    expect(normalizeRecoveryCode(" ab3de-fghjk ")).toBe("AB3DEFGHJK");
    expect(normalizeRecoveryCode("AB3DE FGHJK")).toBe("AB3DEFGHJK");
  });

  it("hashes deterministically and ignores formatting", () => {
    const hash = hashRecoveryCode("AB3DE-FGHJK");
    expect(hash).toHaveLength(64);
    expect(hashRecoveryCode("ab3de fghjk")).toBe(hash);
    expect(hashRecoveryCode("AB3DE-FGHJL")).not.toBe(hash);
  });
});
