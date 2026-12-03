import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { decodeToken, encodeToken } from "@/lib/auth/token";

/**
 * Operator second-factor challenge.
 *
 * A separate cookie from the client challenge: the two populations can sign in
 * on the same browser, and an operator cookie must never be usable as a client
 * session or vice versa.
 */

const COOKIE_NAME = "pb_operator_mfa";
const PURPOSE = "operator-mfa";
const TTL_MS = 5 * 60 * 1000;

export async function createOperatorMfaChallenge(operatorId: string): Promise<void> {
  const store = await cookies();
  store.set(
    COOKIE_NAME,
    encodeToken({ uid: operatorId, exp: Date.now() + TTL_MS, jti: randomUUID() }, PURPOSE),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: TTL_MS / 1000
    }
  );
}

export async function readOperatorMfaChallenge(): Promise<{ uid: string } | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = decodeToken(token, PURPOSE);
  return payload ? { uid: payload.uid } : null;
}

export async function clearOperatorMfaChallenge(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}