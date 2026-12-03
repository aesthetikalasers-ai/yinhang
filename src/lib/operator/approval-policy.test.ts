import { afterEach, describe, expect, it, vi } from "vitest";
import {
  approvalThreshold,
  approvalTtlMs,
  canDecideApproval,
  largeTransferAlertThreshold,
  reminderThresholdMs,
  requiresDualApproval,
  staleClaimMs
} from "./approval-policy";

afterEach(() => vi.unstubAllEnvs());

describe("approvalThreshold", () => {
  it("is 0 (disabled) by default and falls back on invalid input", () => {
    vi.stubEnv("DUAL_APPROVAL_THRESHOLD", "");
    expect(approvalThreshold()).toBe(0);
    vi.stubEnv("DUAL_APPROVAL_THRESHOLD", "nope");
    expect(approvalThreshold()).toBe(0);
    vi.stubEnv("DUAL_APPROVAL_THRESHOLD", "2500");
    expect(approvalThreshold()).toBe(2500);
  });
});

describe("requiresDualApproval", () => {
  it("is single-operator by default", () => {
    vi.stubEnv("DUAL_APPROVAL_THRESHOLD", "");
    expect(requiresDualApproval(50_000, "USD")).toBe(false);
    expect(requiresDualApproval(50_000, "USD", "TRANSFER")).toBe(false);
    expect(requiresDualApproval(50_000, "USD", "BALANCE_ADJUSTMENT")).toBe(false);
  });

  it("compares the base-currency value against the threshold when enabled", () => {
    vi.stubEnv("DUAL_APPROVAL_THRESHOLD", "10000");
    expect(requiresDualApproval(9999, "USD")).toBe(false);
    expect(requiresDualApproval(10000, "USD")).toBe(true);
    // EUR is translated at the indicative rate (1 EUR = 1.0865 USD).
    expect(requiresDualApproval(9300, "EUR")).toBe(true);
  });

  it("treats an invalid or zero threshold as disabled", () => {
    vi.stubEnv("DUAL_APPROVAL_THRESHOLD", "0");
    expect(requiresDualApproval(1_000_000, "USD")).toBe(false);
    vi.stubEnv("DUAL_APPROVAL_THRESHOLD", "not-a-number");
    expect(requiresDualApproval(1_000_000, "USD")).toBe(false);
  });

  it("lets a single operator post a balance adjustment even when transfers are gated", () => {
    vi.stubEnv("DUAL_APPROVAL_THRESHOLD", "10000");
    vi.stubEnv("DUAL_APPROVAL_ADJUSTMENTS", "");
    expect(requiresDualApproval(25_000_000, "USD", "BALANCE_ADJUSTMENT")).toBe(false);
    // Transfers keep the threshold.
    expect(requiresDualApproval(50_000, "USD", "TRANSFER")).toBe(true);
  });

  it("can opt adjustments back into dual approval", () => {
    vi.stubEnv("DUAL_APPROVAL_THRESHOLD", "10000");
    vi.stubEnv("DUAL_APPROVAL_ADJUSTMENTS", "1");
    expect(requiresDualApproval(9999, "USD", "BALANCE_ADJUSTMENT")).toBe(false);
    expect(requiresDualApproval(10000, "USD", "BALANCE_ADJUSTMENT")).toBe(true);
  });
});

describe("canDecideApproval", () => {
  it("requires a different operator", () => {
    expect(canDecideApproval("ops-a", "ops-a")).toBe(false);
    expect(canDecideApproval("ops-a", "ops-b")).toBe(true);
  });
});

describe("expiry and reminder windows", () => {
  it("defaults to a 24h TTL and a 12h reminder", () => {
    vi.stubEnv("DUAL_APPROVAL_TTL_HOURS", "");
    vi.stubEnv("DUAL_APPROVAL_REMIND_HOURS", "");
    expect(approvalTtlMs()).toBe(24 * 60 * 60 * 1000);
    expect(reminderThresholdMs()).toBe(12 * 60 * 60 * 1000);
  });

  it("honours configured hours and ignores invalid values", () => {
    vi.stubEnv("DUAL_APPROVAL_TTL_HOURS", "48");
    vi.stubEnv("DUAL_APPROVAL_REMIND_HOURS", "-2");
    expect(approvalTtlMs()).toBe(48 * 60 * 60 * 1000);
    expect(reminderThresholdMs()).toBe(12 * 60 * 60 * 1000);
  });

  it("releases a stuck claim after 30 minutes", () => {
    expect(staleClaimMs()).toBe(30 * 60 * 1000);
  });
});

describe("large transfer alert", () => {
  it("defaults to 50,000 and can be disabled", () => {
    vi.stubEnv("LARGE_TRANSFER_ALERT", "");
    expect(largeTransferAlertThreshold()).toBe(50_000);
    vi.stubEnv("LARGE_TRANSFER_ALERT", "0");
    expect(largeTransferAlertThreshold()).toBe(0);
  });

  it("ignores invalid values", () => {
    vi.stubEnv("LARGE_TRANSFER_ALERT", "not-a-number");
    expect(largeTransferAlertThreshold()).toBe(0);
  });
});
