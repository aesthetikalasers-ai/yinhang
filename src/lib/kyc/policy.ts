/**
 * KYC rules.
 *
 * Pure predicates so the allowed transitions and the document requirements can
 * be tested without a database. Status names match the Prisma `KycStatus` enum.
 */

export type KycDocumentType =
  | "PASSPORT"
  | "NATIONAL_ID"
  | "DRIVING_LICENCE"
  | "PROOF_OF_ADDRESS"
  | "SELFIE"
  | "SOURCE_OF_FUNDS"
  | "OTHER";

export type KycStatusValue =
  | "NOT_STARTED"
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "ADDITIONAL_INFORMATION_REQUIRED"
  | "APPROVED"
  | "REJECTED"
  | "EXPIRED";

export type KycDocument = {
  type: KycDocumentType;
  status: "UPLOADED" | "APPROVED" | "REJECTED";
};

export const IDENTITY_DOCUMENT_TYPES: KycDocumentType[] = [
  "PASSPORT",
  "NATIONAL_ID",
  "DRIVING_LICENCE"
];

export const KYC_DOCUMENT_TYPES: KycDocumentType[] = [
  "PASSPORT",
  "NATIONAL_ID",
  "DRIVING_LICENCE",
  "PROOF_OF_ADDRESS",
  "SELFIE",
  "SOURCE_OF_FUNDS",
  "OTHER"
];

export function isKycDocumentType(value: string): value is KycDocumentType {
  return (KYC_DOCUMENT_TYPES as string[]).includes(value);
}

export type KycRequirement = "NO_DOCUMENTS" | "MISSING_IDENTITY" | "MISSING_ADDRESS" | "INVALID_STATUS";
export type KycDecision = "APPROVE" | "REJECT" | "REQUEST_INFO";

export function missingRequirements(documents: KycDocument[]): {
  identity: boolean;
  address: boolean;
} {
  const accepted = documents.filter((document) => document.status !== "REJECTED");
  return {
    identity: !accepted.some((document) => IDENTITY_DOCUMENT_TYPES.includes(document.type)),
    address: !accepted.some((document) => document.type === "PROOF_OF_ADDRESS")
  };
}

/** A client may submit when both required groups are present. */
export function canSubmit(
  status: KycStatusValue,
  documents: KycDocument[]
): { ok: true } | { ok: false; reason: KycRequirement } {
  const allowed: KycStatusValue[] = [
    "NOT_STARTED",
    "DRAFT",
    "ADDITIONAL_INFORMATION_REQUIRED",
    "REJECTED"
  ];
  if (!allowed.includes(status)) return { ok: false, reason: "INVALID_STATUS" };

  const accepted = documents.filter((document) => document.status !== "REJECTED");
  if (accepted.length === 0) return { ok: false, reason: "NO_DOCUMENTS" };

  const missing = missingRequirements(documents);
  if (missing.identity) return { ok: false, reason: "MISSING_IDENTITY" };
  if (missing.address) return { ok: false, reason: "MISSING_ADDRESS" };
  return { ok: true };
}

/**
 * Normalises a stored date of birth into the value an `<input type="date">`
 * accepts.
 *
 * Records already in the database use the US `MM/DD/YYYY` form the portal used
 * to accept, and an invalid value leaves the input blank — which then fails the
 * required check and silently blocks the whole form.
 */
export function toDateInputValue(value: string | null | undefined): string {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (us) {
    const [, month, day, year] = us;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

/** Once the file is with the bank, the client cannot change what was submitted. */
export function isKycEditable(status: KycStatusValue): boolean {
  return (
    status === "NOT_STARTED" ||
    status === "DRAFT" ||
    status === "ADDITIONAL_INFORMATION_REQUIRED" ||
    status === "REJECTED"
  );
}

export function decisionToStatus(decision: KycDecision): KycStatusValue {
  if (decision === "APPROVE") return "APPROVED";
  if (decision === "REJECT") return "REJECTED";
  return "ADDITIONAL_INFORMATION_REQUIRED";
}

export function parseDecision(value: string): KycDecision | null {
  return value === "APPROVE" || value === "REJECT" || value === "REQUEST_INFO" ? value : null;
}

/**
 * A document past its expiry cannot support an approval.
 *
 * `expiresAt` is stored as the last moment of the printed date, so the
 * comparison is strict: the document is still valid on the printed day.
 */
export function isDocumentExpired(
  expiresAt: string | Date | null | undefined,
  now: Date = new Date()
): boolean {
  if (!expiresAt) return false;
  const date = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  if (Number.isNaN(date.getTime())) return false;
  return date.getTime() < now.getTime();
}

/** True when at least one non-rejected document has passed its expiry. */
export function hasExpiredDocument(
  documents: Array<{ status: string; expiresAt?: string | Date | null }>,
  now: Date = new Date()
): boolean {
  return documents.some(
    (document) => document.status !== "REJECTED" && isDocumentExpired(document.expiresAt, now)
  );
}
