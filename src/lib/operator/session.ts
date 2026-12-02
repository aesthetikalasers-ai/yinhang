/** Operator session cookie: separate from the client session in name and key. */

import { cookies } from "next/headers";
import { decodeToken, encodeToken } from "@/lib/auth/token";

const COOKIE_NAME = "pb_operator";
const PURPOSE = "operator";
const MAX_AGE_SECONDS = 60 * 60 * 12;

export async function createOperatorSession(id: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, encodeToken({ uid: id, exp: Date.now() + MAX_AGE_SECONDS * 1000 }, PURPOSE), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS
  });
}

export async function destroyOperatorSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function readOperatorSession(): Promise<{ uid: string } | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = decodeToken(token, PURPOSE);
  return payload ? { uid: payload.uid } : null;
}
