import { beforeEach, describe, expect, it, vi } from "vitest";
import { decodeToken, encodeToken } from "./token";

const SECRET = "unit-test-secret-0123456789abcdef0123456789";

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", SECRET);
});

describe("session token", () => {
  it("round-trips the subject, expiry and token id", () => {
    const exp = Date.now() + 60_000;
    const token = encodeToken({ uid: "user-1", exp, jti: "token-1" }, "client");
    expect(decodeToken(token, "client")).toEqual({ uid: "user-1", exp, jti: "token-1" });
  });

  it("refuses an expired token", () => {
    const token = encodeToken({ uid: "user-1", exp: Date.now() - 1, jti: "token-1" }, "client");
    expect(decodeToken(token, "client")).toBeNull();
  });

  it("refuses a token signed for another purpose", () => {
    const token = encodeToken({ uid: "user-1", exp: Date.now() + 60_000, jti: "token-1" }, "client");
    // The operator cookie derives a different key, so a client cookie cannot be
    // replayed as an operator session.
    expect(decodeToken(token, "operator")).toBeNull();
  });

  it("refuses a tampered signature", () => {
    const token = encodeToken({ uid: "user-1", exp: Date.now() + 60_000, jti: "token-1" }, "client");
    const [body, signature] = token.split(".");
    const flipped = `${signature.slice(0, -1)}${signature.endsWith("A") ? "B" : "A"}`;
    expect(decodeToken(`${body}.${flipped}`, "client")).toBeNull();
  });

  it("refuses malformed input", () => {
    expect(decodeToken("", "client")).toBeNull();
    expect(decodeToken("nodot", "client")).toBeNull();
    expect(decodeToken("body.signature.extra", "client")).toBeNull();
  });

  it("keeps jti optional for payload compatibility but callers require it", () => {
    const token = encodeToken({ uid: "user-1", exp: Date.now() + 60_000 }, "client");
    const payload = decodeToken(token, "client");
    expect(payload?.uid).toBe("user-1");
    expect(payload?.jti).toBeUndefined();
  });
});
