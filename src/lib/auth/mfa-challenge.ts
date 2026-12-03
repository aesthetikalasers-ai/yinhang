import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { decodeToken, encodeToken } from "@/lib/auth/token";

/**
 * Short-lived challenge between the password step and the TOTP step.
 *
 * It is a signed cookie, not a session: no portal page accepts it, it expires
 * after five minutes, and it is cleared the moment the second factor succeeds.
 */

const COOKIE_NAME = "pb_mfa";
const PURPOSE = "mfa";
const TTL_MS = 5 * 60 * 1000;

export async function createMfaChallenge(userId: string, remember = false): Promise<void> {
  const store = await cookies();
  store.set(
    COOKIE_NAME,
    encodeToken({ uid: userId, exp: Date.now() + TTL_MS, jti: randomUUID(), remember }, PURPOSE),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: TTL_MS / 1000
    }
  );
}

export async function readMfaChallenge(): Promise<{ uid: string; remember: boolean } | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = decodeToken(token, PURPOSE);
  return payload ? { uid: payload.uid, remember: payload.remember === true } : null;
}

export async function clearMfaChallenge(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
