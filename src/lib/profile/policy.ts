/**
 * Field-level permissions for the client profile.
 *
 * Private banking rule of thumb:
 * - Statutory identity and KYC facts are never directly editable by the client.
 * - Contact preferences can be self-serviced after authentication.
 * - Everything that changes the client record goes through a change request,
 *   which is routed to the relationship team and audited.
 */

export type ProfileFieldPolicy = "readOnly" | "selfService" | "changeRequest";

export type ProfileFieldRule = {
  /** Stable key used by the UI and the change-request payload. */
  key: string;
  /** The row label used by the dataset. */
  label: string;
  policy: ProfileFieldPolicy;
  /** Why this policy applies, shown as a short hint. */
  reason: string;
};

export const PROFILE_FIELD_RULES: Record<string, ProfileFieldRule> = {
  "Full name": { key: "fullName", label: "Full name", policy: "changeRequest", reason: "Legal identity" },
  "Date of birth": { key: "dateOfBirth", label: "Date of birth", policy: "changeRequest", reason: "Legal identity" },
  Nationality: { key: "nationality", label: "Nationality", policy: "changeRequest", reason: "KYC / tax" },
  "Country of residence": {
    key: "residence",
    label: "Country of residence",
    policy: "changeRequest",
    reason: "Tax residency / KYC"
  },
  Email: { key: "email", label: "Email", policy: "changeRequest", reason: "Verified contact" },
  Mobile: { key: "mobile", label: "Mobile", policy: "changeRequest", reason: "Verified contact" },
  "Preferred language": {
    key: "language",
    label: "Preferred language",
    policy: "selfService",
    reason: "Portal preference"
  },
  "Preferred contact": {
    key: "preferredContact",
    label: "Preferred contact",
    policy: "selfService",
    reason: "Service preference"
  },
  "Client number": { key: "clientNumber", label: "Client number", policy: "readOnly", reason: "Bank identifier" },
  "Relationship since": {
    key: "relationshipSince",
    label: "Relationship since",
    policy: "readOnly",
    reason: "Bank record"
  },
  "Support agent": { key: "supportAgent", label: "Support agent", policy: "readOnly", reason: "Support assignment" },
  "Service tier": { key: "serviceTier", label: "Service tier", policy: "readOnly", reason: "Bank decision" },
  "KYC status": { key: "kycStatus", label: "KYC status", policy: "readOnly", reason: "Compliance decision" },
  "KYC review due": {
    key: "kycReviewDue",
    label: "KYC review due",
    policy: "readOnly",
    reason: "Compliance calendar"
  },
  "Risk profile": {
    key: "riskProfile",
    label: "Risk profile",
    policy: "changeRequest",
    reason: "Requires reassessment"
  },
  "Source of funds": {
    key: "sourceOfFunds",
    label: "Source of funds",
    policy: "changeRequest",
    reason: "AML evidence"
  }
};

export function ruleFor(label: string): ProfileFieldRule {
  return (
    PROFILE_FIELD_RULES[label] ?? {
      key: label.toLowerCase().replace(/\s+/g, "-"),
      label,
      policy: "readOnly",
      reason: "Bank record"
    }
  );
}

export function isMissingValue(value: string): boolean {
  const normalised = value.trim().toLowerCase();
  return normalised === "" || normalised === "not provided" || normalised === "—";
}
