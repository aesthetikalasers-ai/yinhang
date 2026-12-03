import { describe, expect, it } from "vitest";
import { validatePassword, MIN_PASSWORD_LENGTH } from "./password-policy";

const context = { email: "alex.tan@example.com", displayName: "Alex Tan" };

describe("validatePassword", () => {
  it("rejects a short password", () => {
    expect(validatePassword("short", context)).toBe("TOO_SHORT");
    expect(validatePassword("a".repeat(MIN_PASSWORD_LENGTH - 1), context)).toBe("TOO_SHORT");
  });

  it("accepts a password at the minimum length", () => {
    expect(validatePassword("a".repeat(MIN_PASSWORD_LENGTH), context)).toBeNull();
  });

  it("rejects an over-long password", () => {
    expect(validatePassword("a".repeat(129), context)).toBe("TOO_LONG");
  });

  it("rejects reusing the current password", () => {
    expect(validatePassword("Str0ng-passphrase", { ...context, currentPassword: "Str0ng-passphrase" })).toBe(
      "SAME_AS_CURRENT"
    );
  });

  it("rejects a password containing the email local part", () => {
    expect(validatePassword("alex.tan-2026-secret", context)).toBe("CONTAINS_IDENTITY");
  });

  it("rejects a password containing the display name", () => {
    expect(validatePassword("secret-Alex Tan-2026", context)).toBe("CONTAINS_IDENTITY");
  });

  it("accepts a normal passphrase", () => {
    expect(validatePassword("quiet-harbour-2026", context)).toBeNull();
  });
});
