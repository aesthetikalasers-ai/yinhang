import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, generateTotpSecret, hotp, otpauthUri, totp, verifyTotp } from "./totp";

// RFC 4226/6238 test secret: the ASCII string "12345678901234567890".
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("base32", () => {
  it("round-trips bytes", () => {
    const bytes = Buffer.from("12345678901234567890", "ascii");
    expect(base32Encode(bytes)).toBe(RFC_SECRET);
    expect(base32Decode(RFC_SECRET).equals(bytes)).toBe(true);
  });

  it("ignores padding and spaces", () => {
    expect(base32Decode("GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ====").length).toBe(20);
  });

  it("rejects characters outside the alphabet", () => {
    expect(() => base32Decode("GEZD1NBV")).toThrowError("INVALID_BASE32");
  });
});

describe("TOTP against RFC 6238 vectors", () => {
  const vectors: Array<[number, string]> = [
    [59, "94287082"],
    [1111111109, "07081804"],
    [1111111111, "14050471"],
    [1234567890, "89005924"],
    [2000000000, "69279037"],
    [20000000000, "65353130"]
  ];

  it.each(vectors)("matches the published code at t=%i", (seconds, expected) => {
    expect(hotp(RFC_SECRET, Math.floor(seconds / 30), 8)).toBe(expected);
  });

  it("uses six digits by default", () => {
    expect(totp(RFC_SECRET, 59_000)).toBe("287082");
  });

  it("refuses a negative counter instead of silently wrapping", () => {
    expect(() => hotp(RFC_SECRET, -1)).toThrow();
  });
});

describe("verifyTotp", () => {
  const now = 600_000; // step 20, far enough from zero for a negative offset

  it("accepts the current step", () => {
    expect(verifyTotp(RFC_SECRET, totp(RFC_SECRET, now), { now })).toBe(20);
  });

  it("accepts one step of clock skew in either direction", () => {
    expect(verifyTotp(RFC_SECRET, totp(RFC_SECRET, now - 30_000), { now })).toBe(19);
    expect(verifyTotp(RFC_SECRET, totp(RFC_SECRET, now + 30_000), { now })).toBe(21);
  });

  it("rejects a code two steps away", () => {
    expect(verifyTotp(RFC_SECRET, totp(RFC_SECRET, now + 60_000), { now })).toBeNull();
    expect(verifyTotp(RFC_SECRET, totp(RFC_SECRET, now - 60_000), { now })).toBeNull();
  });

  it("rejects malformed input", () => {
    expect(verifyTotp(RFC_SECRET, "12345", { now })).toBeNull();
    expect(verifyTotp(RFC_SECRET, "abcdef", { now })).toBeNull();
    expect(verifyTotp(RFC_SECRET, "", { now })).toBeNull();
  });

  it("ignores spaces in a typed code", () => {
    const code = totp(RFC_SECRET, now);
    expect(verifyTotp(RFC_SECRET, `${code.slice(0, 3)} ${code.slice(3)}`, { now })).toBe(20);
  });
});

describe("generateTotpSecret and otpauthUri", () => {
  it("generates a 160-bit base32 secret", () => {
    const secret = generateTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(base32Decode(secret).length).toBe(20);
    expect(generateTotpSecret()).not.toBe(secret);
  });

  it("builds an otpauth URI with the expected parameters", () => {
    const uri = otpauthUri({ secret: RFC_SECRET, account: "alex@example.com" });
    expect(uri.startsWith("otpauth://totp/")).toBe(true);
    expect(uri).toContain("issuer=Private+Bank");
    expect(uri).toContain(`secret=${RFC_SECRET}`);
    expect(uri).toContain("period=30");
    expect(uri).toContain("digits=6");
  });
});
