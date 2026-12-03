/**
 * Signed, stateless tokens used for both the client session and the operator
 * session.
 *
 * Each purpose derives its own HMAC key from `AUTH_SECRET`, so a client cookie
 * cannot be replayed as an operator cookie (and vice versa).
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export type TokenPayload = {
  /** Subject id: user id or operator id. */
  uid: string;
  /** Expiry, epoch milliseconds. */
  exp: number;
  /**
   * Token id. Required for every session issued from now on: the session store
   * checks that this id has not been revoked, which is what makes sign-out
   * immediate instead of "when the cookie expires".
   */
  jti?: string;
  /** Carried through the MFA challenge so "remember this device" survives it. */
  remember?: boolean;
};

const MIN_SECRET_LENGTH = 32;

function signingKey(purpose: string): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= MIN_SECRET_LENGTH) return `${purpose}:${secret}`;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be set to at least 32 characters in production.");
  }
  // Development only: keeps the flow working without extra setup.
  return `${purpose}:development-only-secret-do-not-use-in-production`;
}

export function encodeToken(payload: TokenPayload, purpose: string): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = createHmac("sha256", signingKey(purpose)).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function decodeToken(token: string, purpose: string): TokenPayload | null {
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;

  const body = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  const expected = createHmac("sha256", signingKey(purpose)).update(body).digest("base64url");

  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as TokenPayload;
    if (typeof payload.uid !== "string" || typeof payload.exp !== "number") return null;
    if (payload.exp <= Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
