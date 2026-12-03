import { describe, expect, it } from "vitest";
import {
  MAX_MINOR,
  addMinor,
  amountAtLeast,
  decimalToMinor,
  minorToAmount,
  minorToDecimalString,
  normalizeAmount,
  parseAmountToMinor
} from "./money";

describe("parseAmountToMinor", () => {
  it("parses whole and fractional amounts exactly", () => {
    expect(parseAmountToMinor("0")).toBe(0);
    expect(parseAmountToMinor("0.1")).toBe(10);
    expect(parseAmountToMinor("10.05")).toBe(1005);
    expect(parseAmountToMinor("1,234.50")).toBe(123450);
    expect(parseAmountToMinor("007.5")).toBe(750);
  });

  it("rejects values it cannot represent exactly", () => {
    expect(parseAmountToMinor("1.005")).toBeNull();
    expect(parseAmountToMinor("1e3")).toBeNull();
    expect(parseAmountToMinor("1 000")).toBeNull();
    expect(parseAmountToMinor("abc")).toBeNull();
    expect(parseAmountToMinor("")).toBeNull();
    expect(parseAmountToMinor(Number.NaN)).toBeNull();
    expect(parseAmountToMinor("9999999999999")).toBeNull();
  });

  it("honours sign, zero and limit options", () => {
    expect(parseAmountToMinor("-5.25", { allowNegative: true })).toBe(-525);
    expect(parseAmountToMinor("-5.25")).toBeNull();
    expect(parseAmountToMinor("0", { allowZero: false })).toBeNull();
    expect(parseAmountToMinor("10.01", { maxMinor: 1000 })).toBeNull();
    expect(parseAmountToMinor("9.99", { maxMinor: 1000 })).toBe(999);
    expect(parseAmountToMinor("90000000000.00")).toBe(MAX_MINOR);
  });
});

describe("decimalToMinor", () => {
  it("converts Decimal strings without float drift", () => {
    expect(decimalToMinor("0.1")).toBe(10);
    expect(decimalToMinor("0.2")).toBe(20);
    expect(decimalToMinor("1234.56")).toBe(123456);
    expect(decimalToMinor(-12.34)).toBe(-1234);
    expect(decimalToMinor(null)).toBe(0);
  });
});

describe("minor arithmetic", () => {
  it("adds cents without binary rounding surprises", () => {
    expect(addMinor(decimalToMinor(0.1), decimalToMinor(0.2))).toBe(30);
    expect(minorToAmount(30)).toBe(0.3);
  });

  it("renders a Decimal-safe string", () => {
    expect(minorToDecimalString(5)).toBe("0.05");
    expect(minorToDecimalString(-1234)).toBe("-12.34");
    expect(minorToDecimalString(100000)).toBe("1000.00");
  });

  it("normalises and compares via cents", () => {
    expect(normalizeAmount(1.005)).toBe(1);
    expect(amountAtLeast(10000, 10000)).toBe(true);
    expect(amountAtLeast(9999.99, 10000)).toBe(false);
  });
});
