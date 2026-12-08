import { describe, expect, it } from "vitest";
import {
  computeSign,
  validateSignInput,
  generateServerNonce,
  generateClientNonce,
  bodyToString,
  HEADER_TIMESTAMP,
  HEADER_NONCE,
  HEADER_SIGN,
  HEADER_DEVICE_ID,
  SIGN_WINDOW_MS,
  CLIENT_NONCE_BYTES,
  SERVER_NONCE_BYTES,
  SIGN_HEX_LENGTH,
  CHALLENGE_EXPIRY_MS
} from "./token-sign";

const serverNonce = generateServerNonce();
const clientNonce = generateClientNonce();
const timestamp = Date.now();
const method = "POST";
const path = "/api/test";
const body = JSON.stringify({ foo: "bar" });

describe("constants", () => {
  it("header names are correct", () => {
    expect(HEADER_TIMESTAMP).toBe("X-Request-Ts");
    expect(HEADER_NONCE).toBe("X-Request-Nonce");
    expect(HEADER_SIGN).toBe("X-Request-Sign");
    expect(HEADER_DEVICE_ID).toBe("X-Device-Id");
  });

  it("window and size constants are positive", () => {
    expect(SIGN_WINDOW_MS).toBe(2 * 60 * 1000);
    expect(CLIENT_NONCE_BYTES).toBe(16);
    expect(SERVER_NONCE_BYTES).toBe(32);
    expect(SIGN_HEX_LENGTH).toBe(64);
    expect(CHALLENGE_EXPIRY_MS).toBe(10 * 60 * 1000);
  });
});

describe("generateServerNonce", () => {
  it("returns 64-character hex string (32 bytes)", () => {
    const nonce = generateServerNonce();
    expect(nonce).toHaveLength(SERVER_NONCE_BYTES * 2);
    expect(/^[0-9a-f]{64}$/.test(nonce)).toBe(true);
  });

  it("returns unique values on each call", () => {
    const n1 = generateServerNonce();
    const n2 = generateServerNonce();
    expect(n1).not.toBe(n2);
  });
});

describe("generateClientNonce", () => {
  it("returns 32-character hex string (16 bytes)", () => {
    const nonce = generateClientNonce();
    expect(nonce).toHaveLength(CLIENT_NONCE_BYTES * 2);
    expect(/^[0-9a-f]{32}$/.test(nonce)).toBe(true);
  });
});

describe("computeSign", () => {
  it("returns 64-character hex signature", () => {
    const sign = computeSign(serverNonce, timestamp, clientNonce, method, path, body);
    expect(sign).toHaveLength(SIGN_HEX_LENGTH);
    expect(/^[0-9a-f]{64}$/.test(sign)).toBe(true);
  });

  it("is deterministic for same inputs", () => {
    const s1 = computeSign(serverNonce, timestamp, clientNonce, method, path, body);
    const s2 = computeSign(serverNonce, timestamp, clientNonce, method, path, body);
    expect(s1).toBe(s2);
  });

  it("changes when any input changes", () => {
    const base = computeSign(serverNonce, timestamp, clientNonce, method, path, body);
    expect(computeSign(serverNonce, timestamp + 1, clientNonce, method, path, body)).not.toBe(base);
    expect(computeSign(serverNonce, timestamp, clientNonce + "0", method, path, body)).not.toBe(base);
    expect(computeSign(serverNonce, timestamp, clientNonce, "GET", path, body)).not.toBe(base);
    expect(computeSign(serverNonce, timestamp, clientNonce, method, "/other", body)).not.toBe(base);
    expect(computeSign(serverNonce, timestamp, clientNonce, method, path, "different")).not.toBe(base);
  });

  it("normalizes HTTP method to uppercase", () => {
    const upper = computeSign(serverNonce, timestamp, clientNonce, "POST", path, body);
    const lower = computeSign(serverNonce, timestamp, clientNonce, "post", path, body);
    expect(upper).toBe(lower);
  });

  it("throws on invalid input", () => {
    expect(() => computeSign("", timestamp, clientNonce, method, path, body)).toThrow();
    expect(() => computeSign(serverNonce, -1, clientNonce, method, path, body)).toThrow();
    expect(() => computeSign(serverNonce, timestamp, "", method, path, body)).toThrow();
    expect(() => computeSign(serverNonce, timestamp, clientNonce, "", path, body)).toThrow();
  });
});

describe("validateSignInput", () => {
  it("accepts valid signature", () => {
    const sign = computeSign(serverNonce, timestamp, clientNonce, method, path, body);
    const result = validateSignInput({
      timestamp,
      clientNonce,
      sign,
      serverNonce,
      method,
      path,
      body
    });
    expect(result.valid).toBe(true);
    expect(result.timestampMs).toBe(timestamp);
  });

  it("rejects invalid timestamp", () => {
    const sign = computeSign(serverNonce, timestamp, clientNonce, method, path, body);
    const result = validateSignInput({
      timestamp: "not-a-number",
      clientNonce,
      sign,
      serverNonce,
      method,
      path,
      body
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("INVALID_TIMESTAMP");
  });

  it("rejects timestamp outside window", () => {
    const oldTs = timestamp - SIGN_WINDOW_MS - 1000;
    const oldSign = computeSign(serverNonce, oldTs, clientNonce, method, path, body);
    const result = validateSignInput({
      timestamp: oldTs,
      clientNonce,
      sign: oldSign,
      serverNonce,
      method,
      path,
      body
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("TIMESTAMP_OUT_OF_WINDOW");
  });

  it("rejects invalid client nonce length", () => {
    const sign = computeSign(serverNonce, timestamp, clientNonce, method, path, body);
    const result = validateSignInput({
      timestamp,
      clientNonce: "short",
      sign,
      serverNonce,
      method,
      path,
      body
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("INVALID_CLIENT_NONCE");
  });

  it("rejects invalid sign length", () => {
    const result = validateSignInput({
      timestamp,
      clientNonce,
      sign: "tooshort",
      serverNonce,
      method,
      path,
      body
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("INVALID_SIGN");
  });

  it("rejects sign mismatch", () => {
    const wrongSign = "0".repeat(64);
    const result = validateSignInput({
      timestamp,
      clientNonce,
      sign: wrongSign,
      serverNonce,
      method,
      path,
      body
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("SIGN_MISMATCH");
  });

  it("rejects wrong server nonce", () => {
    const sign = computeSign(serverNonce, timestamp, clientNonce, method, path, body);
    const result = validateSignInput({
      timestamp,
      clientNonce,
      sign,
      serverNonce: "wrongnonce",
      method,
      path,
      body
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("SIGN_MISMATCH");
  });
});

describe("bodyToString", () => {
  it("handles null and undefined", () => {
    expect(bodyToString(null)).toBe("");
    expect(bodyToString(undefined)).toBe("");
  });

  it("passes through strings", () => {
    expect(bodyToString("hello")).toBe("hello");
  });

  it("serializes objects to JSON", () => {
    expect(bodyToString({ a: 1, b: "two" })).toBe('{"a":1,"b":"two"}');
  });

  it("handles Buffer", () => {
    const buf = Buffer.from("test");
    expect(bodyToString(buf)).toBe("test");
  });

  it("handles non-JSON-serializable values", () => {
    expect(bodyToString(Symbol("test"))).toBe("Symbol(test)");
  });
});