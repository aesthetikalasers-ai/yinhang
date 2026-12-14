import { describe, expect, it } from "vitest";
import {
  beneficiaryState,
  canUseBeneficiary,
  coolingHoursRemaining,
  normalizeClientNumber
} from "./policy";

const now = Date.parse("2026-12-10T12:00:00.000Z");

const record = (overrides: Partial<{ status: "ACTIVE" | "BLOCKED"; coolingUntil: string }> = {}) => ({
  status: "ACTIVE" as const,
  coolingUntil: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
  ...overrides
});

describe("beneficiaryState", () => {
  it("is COOLING until the cooling time has passed", () => {
    expect(beneficiaryState(record(), now)).toBe("COOLING");
    expect(beneficiaryState(record(), now + 24 * 60 * 60 * 1000)).toBe("READY");
  });

  it("is BLOCKED regardless of the cooling time", () => {
    expect(beneficiaryState(record({ status: "BLOCKED" }), now + 48 * 60 * 60 * 1000)).toBe("BLOCKED");
  });

  it("treats an unparseable cooling time as not ready", () => {
    expect(beneficiaryState(record({ coolingUntil: "nope" }), now)).toBe("COOLING");
  });
});

describe("canUseBeneficiary", () => {
  it("only allows an active, cooled record", () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    expect(canUseBeneficiary(record({ coolingUntil: future }))).toBe(false);
    expect(canUseBeneficiary(record({ coolingUntil: new Date(Date.now() - 1).toISOString() }))).toBe(true);
  });
});

describe("coolingHoursRemaining", () => {
  it("rounds up to whole hours", () => {
    expect(coolingHoursRemaining(record(), now)).toBe(24);
    expect(
      coolingHoursRemaining(record({ coolingUntil: new Date(now + 90 * 60 * 1000).toISOString() }), now)
    ).toBe(2);
  });

  it("returns zero once ready or blocked", () => {
    expect(coolingHoursRemaining(record({ coolingUntil: new Date(now - 1).toISOString() }), now)).toBe(0);
    expect(coolingHoursRemaining(record({ status: "BLOCKED" }), now)).toBe(0);
  });
});

describe("normalizeClientNumber", () => {
  it("trims and upper-cases", () => {
    expect(normalizeClientNumber("  pb-2026-1234 ")).toBe("PB-2026-1234");
  });
});
