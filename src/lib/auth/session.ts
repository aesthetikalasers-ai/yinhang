/**
 * Client session cookie.
 *
 * The payload is a signed, base64url-encoded JSON object built by `token.ts`.
 * It carries a token id (`jti`) that `session-store.ts` must still recognise as
 * active: that row is what makes revocation immediate, so the cookie is no
 * longer the whole session.
 *
 * Tokens issued before the session store existed have no `jti` and are refused;
 * every user signs in once after this change.
 */

import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { decodeToken, encodeToken, type TokenPayload } from "./token";
import {
  createSessionRecord,
  findActiveSession,
  hashAddress,
  revokeSessionByToken,
  touchSession
} from "./session-store";

const COOKIE_NAME = "pb_session";
const PURPOSE = "client";
const SHORT_SESSION_SECONDS = 60 * 60 * 8;
const REMEMBERED_SESSION_SECONDS = 60 * 60 * 24 * 30;
/** `lastSeenAt` is refreshed at most once per window, not on every request. */
const TOUCH_INTERVAL_MS = 10 * 60 * 1000;

export type SessionPayload = TokenPayload & { jti: string };

async function connection(): Promise<{ userAgent: string | null; ip: string | null }> {
  const store = await headers();
  const forwarded = store.get("x-forwarded-for");
  return {
    userAgent: (store.get("user-agent") ?? "").trim() || null,
    ip: forwarded?.split(",")[0]?.trim() || store.get("x-real-ip") || null
  };
}

export async function createSession(uid: string, remember = false): Promise<void> {
  const maxAge = remember ? REMEMBERED_SESSION_SECONDS : SHORT_SESSION_SECONDS;
  const jti = randomUUID();
  const expiresAt = new Date(Date.now() + maxAge * 1000);
  const { userAgent, ip } = await connection();

  await createSessionRecord({
    subjectId: uid,
    subjectType: "client",
    jti,
    expiresAt,
    userAgent,
    ipHash: hashAddress(ip)
  });

  const store = await cookies();
  store.set(COOKIE_NAME, encodeToken({ uid, exp: expiresAt.getTime(), jti }, PURPOSE), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  const payload = token ? decodeToken(token, PURPOSE) : null;
  // Revoke before clearing, so a copy of the cookie is unusable immediately.
  if (payload?.jti) await revokeSessionByToken(payload.jti).catch(() => undefined);
  store.delete(COOKIE_NAME);
}

export async function readSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = decodeToken(token, PURPOSE);
  if (!payload?.jti) return null;

  const record = await findActiveSession(payload.jti, "client", payload.uid);
  if (!record) return null;

  if (!record.lastSeenAt || Date.now() - Date.parse(record.lastSeenAt) > TOUCH_INTERVAL_MS) {
    await touchSession(record.id).catch(() => undefined);
  }

  return { uid: payload.uid, exp: payload.exp, jti: payload.jti };
}

