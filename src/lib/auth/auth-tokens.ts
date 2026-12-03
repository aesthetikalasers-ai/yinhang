import { randomUUID } from "node:crypto";
import { readJson, writeJson } from "@/lib/storage/json-store";
import { generateAuthToken, hashAuthToken, isAuthTokenUsable } from "./auth-token-utils";

/**
 * One-time credential tokens.
 *
 * Database mode uses `app_auth_tokens`; file mode keeps the same shape in the
 * JSON document store so local development can exercise the real flow.
 */

export type AuthTokenPurpose = "PASSWORD_RESET" | "EMAIL_VERIFICATION";

type StoredToken = {
  id: string;
  userId: string;
  purpose: AuthTokenPurpose;
  tokenHash: string;
  expiresAt: string;
  consumedAt: string | null;
  requestIpHash: string | null;
  createdAt: string;
};

const SCOPE = "auth-tokens";
const MAX_RECORDS = 5000;

function databaseEnabled(): boolean {
  const url = process.env.DATABASE_URL || process.env.DIRECT_URL || "";
  return /^postgres(ql)?:\/\//.test(url) && !url.includes("placeholder");
}

let queue: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readAll(): Promise<StoredToken[]> {
  const rows = await readJson<StoredToken[]>(SCOPE, []);
  return Array.isArray(rows) ? rows : [];
}

/** Returns the raw token; only its hash is persisted. */
export async function issueAuthToken(input: {
  userId: string;
  purpose: AuthTokenPurpose;
  ttlMs: number;
  requestIpHash?: string | null;
}): Promise<string> {
  const rawToken = generateAuthToken();
  const expiresAt = new Date(Date.now() + input.ttlMs);

  if (databaseEnabled()) {
    const { dbIssueToken } = await import("./auth-tokens-db");
    await dbIssueToken({
      userId: input.userId,
      purpose: input.purpose,
      rawToken,
      expiresAt,
      requestIpHash: input.requestIpHash ?? null
    });
    return rawToken;
  }

  await locked(async () => {
    const rows = await readAll();
    const now = new Date().toISOString();
    const invalidated = rows.map((row) =>
      row.userId === input.userId && row.purpose === input.purpose && !row.consumedAt
        ? { ...row, consumedAt: now }
        : row
    );
    const record: StoredToken = {
      id: randomUUID(),
      userId: input.userId,
      purpose: input.purpose,
      tokenHash: hashAuthToken(rawToken),
      expiresAt: expiresAt.toISOString(),
      consumedAt: null,
      requestIpHash: input.requestIpHash ?? null,
      createdAt: now
    };
    const next = [record, ...invalidated].slice(0, MAX_RECORDS);
    await writeJson(SCOPE, next);
  });

  return rawToken;
}

/** Check a token without consuming it, so a bad password does not burn it. */
export async function peekAuthToken(
  rawToken: string,
  purpose: AuthTokenPurpose
): Promise<{ userId: string } | null> {
  if (!rawToken) return null;

  if (databaseEnabled()) {
    const { dbPeekToken } = await import("./auth-tokens-db");
    return dbPeekToken(rawToken, purpose);
  }

  const tokenHash = hashAuthToken(rawToken);
  const rows = await readAll();
  const match = rows.find(
    (row) => row.tokenHash === tokenHash && row.purpose === purpose && isAuthTokenUsable(row)
  );
  return match ? { userId: match.userId } : null;
}

export async function consumeAuthToken(
  rawToken: string,
  purpose: AuthTokenPurpose
): Promise<{ userId: string } | null> {
  if (!rawToken) return null;

  if (databaseEnabled()) {
    const { dbConsumeToken } = await import("./auth-tokens-db");
    return dbConsumeToken(rawToken, purpose);
  }

  return locked(async () => {
    const tokenHash = hashAuthToken(rawToken);
    const rows = await readAll();
    const match = rows.find(
      (row) => row.tokenHash === tokenHash && row.purpose === purpose && isAuthTokenUsable(row)
    );
    if (!match) return null;

    const now = new Date().toISOString();
    await writeJson(
      SCOPE,
      rows.map((row) => (row.id === match.id ? { ...row, consumedAt: now } : row))
    );
    return { userId: match.userId };
  });
}
