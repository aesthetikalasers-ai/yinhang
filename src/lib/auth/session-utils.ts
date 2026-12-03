/**
 * Session record shapes and rules.
 *
 * Kept free of Prisma and Next so they can be unit tested: hashing is
 * deterministic and "is this record still usable" is a pure predicate.
 */

import { createHash } from "node:crypto";

export type SessionSubject = "client" | "operator";

export type SessionRecord = {
  id: string;
  subjectId: string;
  subjectType: SessionSubject;
  jtiHash: string;
  userAgent: string | null;
  ipHash: string | null;
  createdAt: string;
  lastSeenAt: string | null;
  expiresAt: string;
  revokedAt: string | null;
};

/** Only the hash is stored; a database leak does not hand out live cookies. */
export const hashTokenId = (jti: string): string =>
  createHash("sha256").update(jti).digest("hex");

export const hashAddress = (ip: string | null | undefined): string | null =>
  ip ? createHash("sha256").update(ip).digest("hex") : null;

/** A record authorises its token only while it is neither revoked nor expired. */
export function isSessionActive(record: SessionRecord, now = Date.now()): boolean {
  if (record.revokedAt) return false;
  const expires = Date.parse(record.expiresAt);
  return Number.isFinite(expires) && expires > now;
}
