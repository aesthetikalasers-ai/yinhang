import { describe, expect, it } from "vitest";
import {
  canReview,
  canSubmit,
  decisionToStatus,
  hasExpiredDocument,
  isDocumentExpired,
  isKycDocumentType,
  missingRequirements,
  parseDecision,
  type KycDocument
} from "./policy";

const identity: KycDocument = { type: "PASSPORT", status: "UPLOADED" };
const address: KycDocument = { type: "PROOF_OF_ADDRESS", status: "UPLOADED" };

describe("missingRequirements", () => {
  it("reports both requirements when nothing is uploaded", () => {
    expect(missingRequirements([])).toEqual({ identity: true, address: true });
  });

  it("accepts any identity document type", () => {
    expect(missingRequirements([{ type: "DRIVING_LICENCE", status: "UPLOADED" }]).identity).toBe(false);
  });

  it("ignores rejected documents", () => {
    expect(
      missingRequirements([{ type: "PASSPORT", status: "REJECTED" }, address]).identity
    ).toBe(true);
  });
});

describe("canSubmit", () => {
  it("requires an identity document and a proof of address", () => {
    expect(canSubmit("DRAFT", [identity])).toEqual({ ok: false, reason: "MISSING_ADDRESS" });
    expect(canSubmit("DRAFT", [address])).toEqual({ ok: false, reason: "MISSING_IDENTITY" });
    expect(canSubmit("DRAFT", [])).toEqual({ ok: false, reason: "NO_DOCUMENTS" });
    expect(canSubmit("DRAFT", [identity, address])).toEqual({ ok: true });
  });

  it("allows a resubmission after rejection or a request for information", () => {
    expect(canSubmit("REJECTED", [identity, address])).toEqual({ ok: true });
    expect(
      canSubmit("ADDITIONAL_INFORMATION_REQUIRED", [identity, address])
    ).toEqual({ ok: true });
  });

  it("refuses while a review is already open or approved", () => {
    expect(canSubmit("UNDER_REVIEW", [identity, address])).toEqual({
      ok: false,
      reason: "INVALID_STATUS"
    });
    expect(canSubmit("APPROVED", [identity, address])).toEqual({
      ok: false,
      reason: "INVALID_STATUS"
    });
  });
});

describe("review decisions", () => {
  it("only allows a decision while the file is under review", () => {
    expect(canReview("UNDER_REVIEW")).toBe(true);
    expect(canReview("SUBMITTED")).toBe(true);
    expect(canReview("DRAFT")).toBe(false);
    expect(canReview("APPROVED")).toBe(false);
  });

  it("maps each decision to a status", () => {
    expect(decisionToStatus("APPROVE")).toBe("APPROVED");
    expect(decisionToStatus("REJECT")).toBe("REJECTED");
    expect(decisionToStatus("REQUEST_INFO")).toBe("ADDITIONAL_INFORMATION_REQUIRED");
  });

  it("parses only known decisions", () => {
    expect(parseDecision("APPROVE")).toBe("APPROVE");
    expect(parseDecision("approve")).toBeNull();
    expect(parseDecision("")).toBeNull();
  });
});

describe("isKycDocumentType", () => {
  it("accepts catalogue values and rejects others", () => {
    expect(isKycDocumentType("PASSPORT")).toBe(true);
    expect(isKycDocumentType("SOURCE_OF_FUNDS")).toBe(true);
    expect(isKycDocumentType("PASSPORT<script>")).toBe(false);
  });
});

describe("document expiry", () => {
  const now = new Date("2026-06-15T12:00:00Z");

  it("treats a document without an expiry as valid", () => {
    expect(isDocumentExpired(null, now)).toBe(false);
    expect(hasExpiredDocument([{ status: "UPLOADED" }], now)).toBe(false);
  });

  it("expires only after the recorded moment", () => {
    expect(isDocumentExpired("2026-06-15T23:59:59.999Z", now)).toBe(false);
    expect(isDocumentExpired("2026-06-14T23:59:59.999Z", now)).toBe(true);
  });

  it("ignores rejected documents when blocking an approval", () => {
    expect(
      hasExpiredDocument(
        [
          { status: "REJECTED", expiresAt: "2020-01-01T00:00:00Z" },
          { status: "UPLOADED", expiresAt: "2030-01-01T00:00:00Z" }
        ],
        now
      )
    ).toBe(false);
    expect(
      hasExpiredDocument([{ status: "UPLOADED", expiresAt: "2020-01-01T00:00:00Z" }], now)
    ).toBe(true);
  });
});
