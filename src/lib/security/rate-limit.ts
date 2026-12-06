/**
 * Fixed-window rate limiting.
 *
 * With a PostgreSQL database configured the counters live in `app_rate_limits`
 * (see `prisma/migrations/20261217000000_app_rate_limits`), so every serverless
 * instance shares one window. Without one — local development, unit tests — the
 * same interface is served from a Map in process memory. Callers do not change
 * when the backend switches.
 *
 * The table is also created on first use, so a deployment that skips
 * `db:migrate` keeps working; every statement is idempotent.
 *
 * An unreachable database must not lock clients out: the call falls back to the
 * in-process window for `BACKOFF_MS` and warns once, rather than failing the
 * sign-in outright.
 */

type Window = { count: number; resetAt: number };

const buckets = new Map<string, Window>();
const MAX_BUCKETS = 10_000;

export type RateLimitResult = {
  ok: boolean;
  /** Milliseconds until the window resets; 0 when allowed. */
  retryAfterMs: number;
};

const TABLE = "app_rate_limits";
/** Postgres `undefined_table`; the only error that justifies creating the table. */
const UNDEFINED_TABLE = "42P01";
/** How long the shared path stays off after a database error. */
const BACKOFF_MS = 30_000;

type DbModule = typeof import("@/lib/db");

let databaseModule: Promise<DbModule> | null = null;
let tableReady: Promise<void> | null = null;
let backoffUntil = 0;

function loadDatabase(): Promise<DbModule> {
  databaseModule ??= import("@/lib/db");
  return databaseModule;
}

/** The Prisma module when its counters are usable, otherwise null. */
async function sharedBackend(): Promise<DbModule | null> {
  // A unit-test run must not write counters into whatever DATABASE_URL happens
  // to be exported on the developer machine; the integration suite opts in by
  // setting TEST_DATABASE_URL (scripts/test-db.mjs and CI do).
  if (process.env.NODE_ENV === "test" && !process.env.TEST_DATABASE_URL) return null;
  if (Date.now() < backoffUntil) return null;
  try {
    const db = await loadDatabase();
    return db.isDatabaseConfigured() ? db : null;
  } catch {
    return null;
  }
}

function isMissingTable(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  const message = error instanceof Error ? error.message : "";
  return code === UNDEFINED_TABLE || /relation "?app_rate_limits"? does not exist/i.test(message);
}

function ensureTable(db: DbModule): Promise<void> {
  tableReady ??= db.prisma
    .$executeRawUnsafe(
      `CREATE TABLE IF NOT EXISTS "${TABLE}" (
         "key"      TEXT PRIMARY KEY,
         "count"    INTEGER NOT NULL DEFAULT 0,
         "reset_at" TIMESTAMPTZ NOT NULL
       )`
    )
    .then(() => undefined)
    .catch((error: unknown) => {
      // Allow the next call to retry instead of caching a transient failure.
      tableReady = null;
      throw error;
    });
  return tableReady;
}

async function withTable<T>(db: DbModule, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    await ensureTable(db);
    return run();
  }
}

type CounterRow = { count: number | bigint | string; reset_at: Date | string };

function toResult(row: CounterRow | undefined, limit: number, now: number): RateLimitResult {
  if (!row) return { ok: true, retryAfterMs: 0 };
  const count = Number(row.count);
  const resetAt = row.reset_at instanceof Date ? row.reset_at.getTime() : new Date(row.reset_at).getTime();
  if (!Number.isFinite(resetAt) || resetAt <= now) return { ok: true, retryAfterMs: 0 };
  if (count <= limit) return { ok: true, retryAfterMs: 0 };
  return { ok: false, retryAfterMs: Math.max(0, resetAt - now) };
}

async function consumeShared(
  db: DbModule,
  key: string,
  limit: number,
  windowMs: number,
  now: number
): Promise<RateLimitResult> {
  const rows = await withTable(db, () =>
    db.prisma.$queryRawUnsafe<CounterRow[]>(
      `INSERT INTO "${TABLE}" ("key", "count", "reset_at")
       VALUES ($1, 1, $3)
       ON CONFLICT ("key") DO UPDATE SET
         "count" = CASE
           WHEN "${TABLE}"."reset_at" <= $2 THEN 1
           ELSE "${TABLE}"."count" + 1
         END,
         "reset_at" = CASE
           WHEN "${TABLE}"."reset_at" <= $2 THEN $3
           ELSE "${TABLE}"."reset_at"
         END
       RETURNING "count", "reset_at"`,
      key,
      new Date(now),
      new Date(now + windowMs)
    )
  );
  return toResult(rows[0], limit, now);
}

async function peekShared(
  db: DbModule,
  key: string,
  limit: number,
  now: number
): Promise<RateLimitResult> {
  const rows = await withTable(db, () =>
    db.prisma.$queryRawUnsafe<CounterRow[]>(
      `SELECT "count", "reset_at" FROM "${TABLE}" WHERE "key" = $1 LIMIT 1`,
      key
    )
  );
  return toResult(rows[0], limit, now);
}

/**
 * Run one shared-counter operation.
 *
 * Returns null when no database is configured, when a previous failure is
 * still in its backoff window, or when the statement failed. The caller then
 * uses the in-process window, which is what a local deployment does anyway.
 */
async function runShared<T>(run: (db: DbModule) => Promise<T>): Promise<T | null> {
  const db = await sharedBackend();
  if (!db) return null;
  try {
    return await run(db);
  } catch (error) {
    if (Date.now() >= backoffUntil) {
      backoffUntil = Date.now() + BACKOFF_MS;
      console.warn(
        "[rate-limit] shared counter unavailable, using the in-process window:",
        error instanceof Error ? error.message : error
      );
    }
    return null;
  }
}

function consumeMemory(key: string, limit: number, windowMs: number, now: number): RateLimitResult {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > MAX_BUCKETS) {
      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(bucketKey);
      }
    }
    return { ok: true, retryAfterMs: 0 };
  }

  current.count += 1;
  if (current.count <= limit) return { ok: true, retryAfterMs: 0 };
  return { ok: false, retryAfterMs: current.resetAt - now };
}

function peekMemory(key: string, limit: number, now: number): RateLimitResult {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) return { ok: true, retryAfterMs: 0 };
  if (current.count <= limit) return { ok: true, retryAfterMs: 0 };
  return { ok: false, retryAfterMs: current.resetAt - now };
}

/** Count one attempt against `key` and report whether it is still allowed. */
export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): Promise<RateLimitResult> {
  const shared = await runShared((db) => consumeShared(db, key, limit, windowMs, now));
  return shared ?? consumeMemory(key, limit, windowMs, now);
}

/**
 * Read a counter without counting another attempt.
 *
 * Sign-in throttling needs this: only *failed* attempts should consume the
 * per-account budget, and the check has to run before the password is verified.
 */
export async function peekRateLimit(
  key: string,
  limit: number,
  now = Date.now()
): Promise<RateLimitResult> {
  const shared = await runShared((db) => peekShared(db, key, limit, now));
  return shared ?? peekMemory(key, limit, now);
}

/** Drop one counter, e.g. after a successful sign-in clears the failures. */
export async function resetRateLimit(key: string): Promise<void> {
  buckets.delete(key);
  await runShared((db) =>
    db.prisma.$executeRawUnsafe(`DELETE FROM "${TABLE}" WHERE "key" = $1`, key)
  );
}

/** Test helper: clears the in-process map only. */
export function resetMemoryBuckets(): void {
  buckets.clear();
}

/**
 * Delete windows that have already elapsed; their counters can never block
 * again. Call it from the maintenance job so the table stays small.
 */
export async function pruneRateLimits(now = Date.now()): Promise<number> {
  for (const [bucketKey, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(bucketKey);
  }
  const shared = await runShared((db) =>
    db.prisma.$executeRawUnsafe(`DELETE FROM "${TABLE}" WHERE "reset_at" <= $1`, new Date(now))
  );
  return shared ?? 0;
}
