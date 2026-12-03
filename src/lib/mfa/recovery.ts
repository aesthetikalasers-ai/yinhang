import { createHash, randomInt } from "node:crypto";

/**
 * Recovery codes: ten single-use codes, shown once at enrolment and stored only
 * as hashes. Crockford-style alphabet avoids characters that are easy to
 * confuse when read from paper.
 */

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 10;

export function generateRecoveryCodes(count = 10): string[] {
  const codes = new Set<string>();
  while (codes.size < count) {
    let raw = "";
    for (let index = 0; index < CODE_LENGTH; index += 1) {
      raw += ALPHABET[randomInt(ALPHABET.length)];
    }
    codes.add(`${raw.slice(0, 5)}-${raw.slice(5)}`);
  }
  return [...codes];
}

/** Uppercase, strip spaces and dashes, so a typed code matches a stored hash. */
export function normalizeRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export const hashRecoveryCode = (input: string): string =>
  createHash("sha256").update(normalizeRecoveryCode(input)).digest("hex");
