import { randomUUID } from "node:crypto";
import { isDatabaseConfigured, prisma } from "@/lib/db";
import { readJson, writeJson } from "@/lib/storage/json-store";
import {
  hashAddress,
  hashTokenId,
  isSessionActive,
  type SessionRecord,
  type SessionSubject
} from "./session-utils";

/**
 * Revocable session records.
 *
 * The cookie is a signed `{ uid, exp, jti }`. This store is the authority on
 * whether a `jti` is still allowed: `readSession` refuses a token whose record is
 * missing, revoked or expired. That makes "sign out every device", "freeze the
 * account" and "operator signs out" take effect on the next request instead of
 * at cookie expiry.
 *
 * Only the sha256 of the token id is stored, so a leaked database does not hand
 * out working cookies.
 */

export type { SessionRecord, SessionSubject };
export { hashAddress, hashTokenId };

const SCOPE = "sessions";
/** File backend only: the list is trimmed so `.data/` cannot grow forever. */
const MAX_RECORDS = 5000;

let queue: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readAll(): Promise<SessionRecord[]> {
  const rows = await readJson<SessionRecord[]>(SCOPE, []);
  return Array.isArray(rows) ? rows : [];
}

export async function createSessionRecord(input: {
  subjectId: string;
  subjectType: SessionSubject;
  jti: string;
  expiresAt: Date;
  userAgent: string | null;
  ipHash: string | null;
}): Promise<void> {
  const record: SessionRecord = {
    id: randomUUID(),
    subjectId: input.subjectId,
    subjectType: input.subjectType,
    jtiHash: hashTokenId(input.jti),
    userAgent: input.userAgent ? input.userAgent.slice(0, 200) : null,
    ipHash: input.ipHash,
    createdAt: new Date().toISOString(),
    lastSeenAt: null,
    expiresAt: input.expiresAt.toISOString(),
    revokedAt: null
  };

  if (isDatabaseConfigured()) {
    await prisma.appSession.create({
      data: {
        id: record.id,
        subjectId: record.subjectId,
        subjectType: record.subjectType,
        jtiHash: record.jtiHash,
        userAgent: record.userAgent,
        ipHash: record.ipHash,
        expiresAt: input.expiresAt,
        lastSeenAt: null,
        revokedAt: null
      }
    });
    return;
  }

  await locked(async () => {
    const rows = await readAll();
    const next = [record, ...rows.filter((row) => Date.parse(row.expiresAt) > Date.now())];
    await writeJson(SCOPE, next.slice(0, MAX_RECORDS));
  });
}

/** The record that still authorises this token, or null. */
export async function findActiveSession(
  jti: string,
  subjectType: SessionSubject,
  subjectId: string
): Promise<SessionRecord | null> {
  const jtiHash = hashTokenId(jti);

  if (isDatabaseConfigured()) {
    const row = await prisma.appSession.findUnique({ where: { jtiHash } });
    if (!row) return null;
    if (row.subjectType !== subjectType || row.subjectId !== subjectId) return null;
    if (row.revokedAt || row.expiresAt.getTime() <= Date.now()) return null;
    return {
      id: row.id,
      subjectId: row.subjectId,
      subjectType: row.subjectType as SessionSubject,
      jtiHash: row.jtiHash,
      userAgent: row.userAgent,
      ipHash: row.ipHash,
      createdAt: row.createdAt.toISOString(),
      lastSeenAt: row.lastSeenAt ? row.lastSeenAt.toISOString() : null,
      expiresAt: row.expiresAt.toISOString(),
      // The guard above returned for any revoked row, so an active record has none.
      revokedAt: null
    };
  }

  const rows = await readAll();
  const match = rows.find((row) => row.jtiHash === jtiHash);
  if (!match) return null;
  if (match.subjectType !== subjectType || match.subjectId !== subjectId) return null;
  return isSessionActive(match) ? match : null;
}

/** Record that the session was used; callers throttle this. */
export async function touchSession(id: string): Promise<void> {
  const now = new Date();
  if (isDatabaseConfigured()) {
    await prisma.appSession.update({ where: { id }, data: { lastSeenAt: now } });
    return;
  }
  await locked(async () => {
    const rows = await readAll();
    await writeJson(
      SCOPE,
      rows.map((row) => (row.id === id ? { ...row, lastSeenAt: now.toISOString() } : row))
    );
  });
}

export async function revokeSessionByToken(jti: string): Promise<void> {
  const jtiHash = hashTokenId(jti);
  if (isDatabaseConfigured()) {
    await prisma.appSession.updateMany({
      where: { jtiHash, revokedAt: null },
      data: { revokedAt: new Date() }
    });
    return;
  }
  await locked(async () => {
    const rows = await readAll();
    const now = new Date().toISOString();
    await writeJson(
      SCOPE,
      rows.map((row) => (row.jtiHash === jtiHash && !row.revokedAt ? { ...row, revokedAt: now } : row))
    );
  });
}

/** Sign out every other device for one subject. */
export async function revokeSubjectSessions(
  subjectId: string,
  subjectType: SessionSubject,
  options?: { exceptJti?: string | null }
): Promise<number> {
  const exceptHash = options?.exceptJti ? hashTokenId(options.exceptJti) : null;

  if (isDatabaseConfigured()) {
    const result = await prisma.appSession.updateMany({
      where: {
        subjectId,
        subjectType,
        revokedAt: null,
        ...(exceptHash ? { jtiHash: { not: exceptHash } } : {})
      },
      data: { revokedAt: new Date() }
    });
    return result.count;
  }

  return locked(async () => {
    const rows = await readAll();
    const now = new Date().toISOString();
    let changed = 0;
    const next = rows.map((row) => {
      if (row.subjectId !== subjectId || row.subjectType !== subjectType) return row;
      if (row.revokedAt) return row;
      if (exceptHash && row.jtiHash === exceptHash) return row;
      changed += 1;
      return { ...row, revokedAt: now };
    });
    await writeJson(SCOPE, next);
    return changed;
  });
}

/** Revoke one record, but only when it belongs to the subject asking. */
export async function revokeSessionById(
  id: string,
  subjectId: string,
  subjectType: SessionSubject
): Promise<boolean> {
  if (isDatabaseConfigured()) {
    const result = await prisma.appSession.updateMany({
      where: { id, subjectId, subjectType, revokedAt: null },
      data: { revokedAt: new Date() }
    });
    return result.count === 1;
  }

  return locked(async () => {
    const rows = await readAll();
    const now = new Date().toISOString();
    let changed = false;
    const next = rows.map((row) => {
      if (row.id !== id || row.subjectId !== subjectId || row.subjectType !== subjectType) return row;
      if (row.revokedAt) return row;
      changed = true;
      return { ...row, revokedAt: now };
    });
    if (changed) await writeJson(SCOPE, next);
    return changed;
  });
}

export async function listActiveSessions(
  subjectId: string,
  subjectType: SessionSubject
): Promise<SessionRecord[]> {
  if (isDatabaseConfigured()) {
    const rows = await prisma.appSession.findMany({
      where: { subjectId, subjectType, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      take: 50
    });
    return rows.map((row) => ({
      id: row.id,
      subjectId: row.subjectId,
      subjectType: row.subjectType as SessionSubject,
      jtiHash: row.jtiHash,
      userAgent: row.userAgent,
      ipHash: row.ipHash,
      createdAt: row.createdAt.toISOString(),
      lastSeenAt: row.lastSeenAt ? row.lastSeenAt.toISOString() : null,
      expiresAt: row.expiresAt.toISOString(),
      revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null
    }));
  }

  const rows = await readAll();
  return rows
    .filter(
      (row) =>
        row.subjectId === subjectId &&
        row.subjectType === subjectType &&
        isSessionActive(row)
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 50);
}
