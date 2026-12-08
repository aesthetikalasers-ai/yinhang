import { describe, expect, it } from "vitest";
import {
  computeDeviceId,
  validateRawFingerprint,
  validateFingerprintRegisterBody,
  deviceIdsEqual,
  DEVICE_ID_LENGTH,
  FIELD_LIMITS
} from "./fingerprint";

const baseFingerprint = {
  userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
  screen: "1920x1080",
  language: "zh-CN",
  platform: "Win32",
  hardwareConcurrency: 8,
  timezone: "Asia/Shanghai",
  cookieEnabled: true,
  doNotTrack: null,
  canvasFp: null,
  audioFp: null,
  fonts: null
};

describe("computeDeviceId", () => {
  it("returns a 32-character hex string", () => {
    const id = computeDeviceId(baseFingerprint);
    expect(id).toHaveLength(DEVICE_ID_LENGTH);
    expect(/^[0-9a-f]{32}$/.test(id)).toBe(true);
  });

  it("returns deterministic result for same input", () => {
    const id1 = computeDeviceId(baseFingerprint);
    const id2 = computeDeviceId(baseFingerprint);
    expect(id1).toBe(id2);
  });

  it("returns different result for different input", () => {
    const id1 = computeDeviceId(baseFingerprint);
    const id2 = computeDeviceId({ ...baseFingerprint, language: "en-US" });
    expect(id1).not.toBe(id2);
  });

  it("handles null and missing fields gracefully", () => {
    const id = computeDeviceId({
      ...baseFingerprint,
      hardwareConcurrency: null,
      canvasFp: null,
      audioFp: null,
      fonts: null
    });
    expect(id).toHaveLength(DEVICE_ID_LENGTH);
  });
});

describe("validateRawFingerprint", () => {
  it("accepts valid fingerprint", () => {
    expect(validateRawFingerprint(baseFingerprint)).toBe(true);
  });

  it("rejects non-object input", () => {
    expect(validateRawFingerprint(null)).toBe(false);
    expect(validateRawFingerprint(undefined)).toBe(false);
    expect(validateRawFingerprint("string")).toBe(false);
    expect(validateRawFingerprint(123)).toBe(false);
    expect(validateRawFingerprint([1, 2, 3])).toBe(false);
  });

  it("rejects missing required fields", () => {
    const { userAgent: _ua, ...rest } = baseFingerprint;
    void _ua;
    expect(validateRawFingerprint(rest)).toBe(false);
  });

  it("rejects fields exceeding length limits", () => {
    expect(
      validateRawFingerprint({
        ...baseFingerprint,
        userAgent: "a".repeat(FIELD_LIMITS.userAgent + 1)
      })
    ).toBe(false);

    expect(
      validateRawFingerprint({
        ...baseFingerprint,
        language: "a".repeat(FIELD_LIMITS.language + 1)
      })
    ).toBe(false);
  });

  it("rejects wrong types", () => {
    expect(
      validateRawFingerprint({
        ...baseFingerprint,
        cookieEnabled: "yes" as unknown as boolean
      })
    ).toBe(false);

    expect(
      validateRawFingerprint({
        ...baseFingerprint,
        hardwareConcurrency: "8" as unknown as number
      })
    ).toBe(false);
  });

  it("accepts null for optional fields", () => {
    expect(
      validateRawFingerprint({
        ...baseFingerprint,
        doNotTrack: null,
        canvasFp: null,
        audioFp: null,
        fonts: null
      })
    ).toBe(true);
  });

  it("accepts valid nullable strings within limits", () => {
    expect(
      validateRawFingerprint({
        ...baseFingerprint,
        doNotTrack: "1",
        canvasFp: "data:image/png;base64,abc",
        audioFp: "0.1,0.2,0.3",
        fonts: "Arial,Times New Roman"
      })
    ).toBe(true);
  });
});

describe("validateFingerprintRegisterBody", () => {
  it("accepts valid body with nonce", () => {
    expect(
      validateFingerprintRegisterBody({ ...baseFingerprint, nonce: "a".repeat(32) })
    ).toBe(true);
  });

  it("rejects missing nonce", () => {
    expect(validateFingerprintRegisterBody(baseFingerprint)).toBe(false);
  });

  it("rejects nonce shorter than minimum", () => {
    expect(
      validateFingerprintRegisterBody({
        ...baseFingerprint,
        nonce: "short"
      })
    ).toBe(false);
  });
});

describe("deviceIdsEqual", () => {
  it("returns true for equal IDs", () => {
    const id = "abcdef1234567890abcdef1234567890";
    expect(deviceIdsEqual(id, id)).toBe(true);
  });

  it("returns false for different IDs", () => {
    expect(deviceIdsEqual("aaa", "bbb")).toBe(false);
  });

  it("returns false for different lengths", () => {
    expect(deviceIdsEqual("abc", "abcd")).toBe(false);
  });

  it("handles empty strings", () => {
    expect(deviceIdsEqual("", "")).toBe(true);
    expect(deviceIdsEqual("", "a")).toBe(false);
  });

  it("handles non-string input", () => {
    expect(deviceIdsEqual(null as unknown as string, "abc")).toBe(false);
    expect(deviceIdsEqual("abc", undefined as unknown as string)).toBe(false);
  });
});