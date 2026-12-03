import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateRange,
  formatMoney,
  formatMoneySigned,
  formatPctSigned
} from "./format";

describe("formatMoney", () => {
  it("formats whole amounts with two decimals", () => {
    expect(formatMoney(1234.5, "USD")).toBe("USD 1,234.50");
  });

  it("puts the sign before the currency", () => {
    expect(formatMoney(-1234.5, "USD")).toBe("-USD 1,234.50");
    expect(formatMoney(1234.5, "USD")).toBe("USD 1,234.50");
  });

  it("compacts large amounts only when asked", () => {
    expect(formatMoney(1_500_000, "USD", true)).toBe("USD 1.50M");
    expect(formatMoney(1_500_000, "USD")).toBe("USD 1,500,000.00");
    expect(formatMoney(1_500, "USD", true)).toBe("USD 1.5K");
  });
});

describe("formatMoneySigned", () => {
  it("uses an explicit sign so a movement is unambiguous", () => {
    expect(formatMoneySigned(1200)).toBe("+$1.2k");
    expect(formatMoneySigned(-1200)).toBe("−$1.2k");
    expect(formatMoneySigned(0)).toBe("$0.00");
    expect(formatMoneySigned(1_500_000)).toBe("+$1.5M");
  });
});

describe("formatPctSigned", () => {
  it("always shows one decimal and a sign", () => {
    expect(formatPctSigned(1.24)).toBe("+1.2%");
    expect(formatPctSigned(-0.44)).toBe("−0.4%");
    expect(formatPctSigned(0)).toBe("0.0%");
  });
});

describe("formatDate", () => {
  it("returns an em dash for a missing date instead of Invalid Date", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate(undefined)).toBe("—");
    expect(formatDate("not-a-date")).toBe("—");
  });

  it("formats a valid ISO date", () => {
    expect(formatDate("2026-12-03T00:00:00.000Z", "en")).toContain("2026");
  });

  it("formats a range from both endpoints", () => {
    const label = formatDateRange(new Date("2026-01-01T00:00:00Z"), new Date("2026-12-02T00:00:00Z"), "en");
    expect(label).toContain("2026");
    expect(label).toContain("–");
  });
});
