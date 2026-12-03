/**
 * Beneficiary rules.
 *
 * A new payee is usable only after a cooling period. Pure functions so the
 * timing can be tested without a database.
 */

export const COOLING_PERIOD_MS = 24 * 60 * 60 * 1000;

export type BeneficiaryState = "READY" | "COOLING" | "BLOCKED";

export function beneficiaryState(
  beneficiary: { status: "ACTIVE" | "BLOCKED"; coolingUntil: string },
  now = Date.now()
): BeneficiaryState {
  if (beneficiary.status !== "ACTIVE") return "BLOCKED";
  const readyAt = Date.parse(beneficiary.coolingUntil);
  if (!Number.isFinite(readyAt)) return "COOLING";
  return readyAt <= now ? "READY" : "COOLING";
}

export function canUseBeneficiary(beneficiary: {
  status: "ACTIVE" | "BLOCKED";
  coolingUntil: string;
}): boolean {
  return beneficiaryState(beneficiary) === "READY";
}

/** Whole hours left in the cooling period, rounded up; 0 when ready. */
export function coolingHoursRemaining(
  beneficiary: { status: "ACTIVE" | "BLOCKED"; coolingUntil: string },
  now = Date.now()
): number {
  if (beneficiaryState(beneficiary, now) !== "COOLING") return 0;
  const readyAt = Date.parse(beneficiary.coolingUntil);
  return Math.max(0, Math.ceil((readyAt - now) / (60 * 60 * 1000)));
}

export function normalizeClientNumber(value: string): string {
  return value.trim().toUpperCase();
}
