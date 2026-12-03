import { createHash, randomBytes } from "node:crypto";

/** 32 bytes of entropy: guessing a reset token is not a realistic attack. */
export const AUTH_TOKEN_BYTES = 32;

export function generateAuthToken(): string {
  return randomBytes(AUTH_TOKEN_BYTES).toString("base64url");
}

export const hashAuthToken = (raw: string): string =>
  createHash("sha256").update(raw).digest("hex");

export function isAuthTokenUsable(
  token: { consumedAt: string | null; expiresAt: string },
  now = Date.now()
): boolean {
  if (token.consumedAt) return false;
  const expires = Date.parse(token.expiresAt);
  return Number.isFinite(expires) && expires > now;
}
