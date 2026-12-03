/** Operator session cookie: separate from the client session in name and key. */

import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { decodeToken, encodeToken } from "@/lib/auth/token";
import {
  createSessionRecord,
  findActiveSession,
  hashAddress,
  revokeSessionByToken
} from "@/lib/auth/session-store";

const COOKIE_NAME = "pb_operator";
const PURPOSE = "operator";
const MAX_AGE_SECONDS = 60 * 60 * 12;

export async function createOperatorSession(id: string): Promise<void> {
  const jti = randomUUID();
  const expiresAt = new Date(Date.now() + MAX_AGE_SECONDS * 1000);
  const incoming = await headers();
  const forwarded = incoming.get("x-forwarded-for");

  await createSessionRecord({
    subjectId: id,
    subjectType: "operator",
    jti,
    expiresAt,
    userAgent: (incoming.get("user-agent") ?? "").trim() || null,
    ipHash: hashAddress(forwarded?.split(",")[0]?.trim() || incoming.get("x-real-ip"))
  });

  const store = await cookies();
  store.set(COOKIE_NAME, encodeToken({ uid: id, exp: expiresAt.getTime(), jti }, PURPOSE), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS
  });
}

export async function destroyOperatorSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  const payload = token ? decodeToken(token, PURPOSE) : null;
  if (payload?.jti) await revokeSessionByToken(payload.jti).catch(() => undefined);
  store.delete(COOKIE_NAME);
}

export async function readOperatorSession(): Promise<{ uid: string } | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = decodeToken(token, PURPOSE);
  if (!payload?.jti) return null;

  const record = await findActiveSession(payload.jti, "operator", payload.uid);
  return record ? { uid: payload.uid } : null;
}

