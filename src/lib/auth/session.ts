/**
 * Client session cookie.
 *
 * The payload is a signed, base64url-encoded JSON object built by `token.ts`.
 * Swap this module for a database-backed session store when the PostgreSQL
 * schema is live; nothing else in the app reads the cookie directly.
 */

import { cookies } from "next/headers";
import { decodeToken, encodeToken, type TokenPayload } from "./token";

const COOKIE_NAME = "pb_session";
const PURPOSE = "client";
const SHORT_SESSION_SECONDS = 60 * 60 * 8;
const REMEMBERED_SESSION_SECONDS = 60 * 60 * 24 * 30;

export type SessionPayload = TokenPayload;

export async function createSession(uid: string, remember = false): Promise<void> {
  const maxAge = remember ? REMEMBERED_SESSION_SECONDS : SHORT_SESSION_SECONDS;
  const store = await cookies();
  store.set(COOKIE_NAME, encodeToken({ uid, exp: Date.now() + maxAge * 1000 }, PURPOSE), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function readSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  return token ? decodeToken(token, PURPOSE) : null;
}
