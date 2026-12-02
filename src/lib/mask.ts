/**
 * Masking helpers for personal data rendered outside a verified request:
 * the portal never shows a full phone number, email address or date of birth
 * in a standing view.
 */

export function maskPhone(value: string): string {
  const prefix = value.trim().split(/\s+/)[0] ?? "";
  const digits = value.replace(/\D/g, "");
  return `${prefix} **** ${digits.slice(-4)}`;
}

export function maskEmail(value: string): string {
  const [local, domain] = value.split("@");
  if (!domain) return value;
  return `${local.slice(0, 1)}***@${domain}`;
}

export function maskYear(value: string): string {
  return value.replace(/\d{4}/, "****");
}

/** Dispatch on the field label used in the profile tables. */
export function maskField(label: string, value: string): string {
  if (!value.trim()) return "Not provided";

  switch (label) {
    case "Email":
      return maskEmail(value);
    case "Mobile":
      return maskPhone(value);
    case "Date of birth":
      return maskYear(value);
    default:
      return value;
  }
}