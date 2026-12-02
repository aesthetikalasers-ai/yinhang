/**
 * Prisma client singleton.
 *
 * The three stores (`src/lib/auth/store.ts`, `src/lib/ledger/store.ts`,
 * `src/lib/operator/store.ts`) switch between this client and the `.data/*.json`
 * files at runtime, based on whether `DATABASE_URL` holds a real connection
 * string. Callers never see the difference.
 *
 *   1. point DATABASE_URL/DIRECT_URL at a real database (`npm run db:setup`)
 *   2. run `npm run db:check` to confirm connectivity
 *   3. `npm run db:migrate` to apply the schema in `prisma/migrations`
 */

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: unknown;
  basePrisma?: PrismaClient;
};

/**
 * Connection string used for queries at runtime.
 *
 * The ledger moves money inside interactive transactions (`prisma.$transaction`).
 * Supabase's transaction pooler (port 6543) is free to hand the statements of a
 * single interactive transaction to different backends under concurrency, which
 * surfaces as `P2028: Transaction not found`. The session-mode connection
 * (port 5432, `DIRECT_URL`) pins one backend for the whole transaction, so it is
 * preferred here; `DATABASE_URL` remains the fallback for plain PostgreSQL.
 */
/**
 * Connection parameters for a serverless host.
 *
 * Every invocation is its own process, so a pool of eight connections per
 * instance multiplies into hundreds of backends and Supabase answers with
 * `too many clients` or a pool timeout (`P2024`) — which surfaces to the client
 * as a failed page. One connection per instance plus a short wait is the
 * documented pairing for Prisma on serverless Postgres.
 *
 * Values already present in the connection string win, so an operator can still
 * override them deliberately.
 */
function tunedUrl(raw: string): string {
  try {
    const url = new URL(raw);
    const serverless = Boolean(process.env.VERCEL) || Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
    const set = (key: string, value: string) => {
      if (!url.searchParams.has(key)) url.searchParams.set(key, value);
    };

    // Fail fast instead of hanging when the database is unreachable.
    set("connect_timeout", "10");
    if (serverless) {
      set("connection_limit", "1");
      set("pool_timeout", "10");
    }
    return url.toString();
  } catch {
    return raw;
  }
}

export function runtimeUrl(): string | undefined {
  const raw = process.env.DIRECT_URL || process.env.DATABASE_URL;
  return raw ? tunedUrl(raw) : undefined;
}

const url = runtimeUrl();

/**
 * Connection-level failures that mean "the statement never ran".
 *
 * Supabase's pooler closes idle backends, so a pooled socket can be dead while
 * Prisma still holds it. The first statement on such a socket fails with
 * `P1017` (server closed the connection), `P1001` (cannot reach) or `P2024`
 * (pool timeout) without having executed anything, so running it again once is
 * safe. Everything else — constraint violations, `P2028` transaction loss —
 * propagates untouched.
 */
const RETRYABLE = new Set(["P1017", "P1001", "P1002", "P2024"]);

const isRetryable = (error: unknown): boolean => {
  const code = (error as { code?: string } | null)?.code;
  return typeof code === "string" && RETRYABLE.has(code);
};

const basePrisma = globalForPrisma.basePrisma ?? (url ? new PrismaClient({ datasourceUrl: url }) : new PrismaClient());

/**
 * A single retry around every model operation.
 *
 * Interactive transactions are deliberately *not* covered: Prisma does not
 * apply query extensions to the `tx` client, which is the behaviour we want —
 * a half-finished money movement must surface to the caller rather than be
 * replayed behind its back.
 */
const extended = basePrisma.$extends({
  name: "retry-transient-connections",
  query: {
    async $allOperations({ args, query }) {
      try {
        return await query(args);
      } catch (error) {
        if (!isRetryable(error)) throw error;
        return query(args);
      }
    }
  }
});

export const prisma: typeof extended = (globalForPrisma.prisma as typeof extended) ?? extended;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.basePrisma = basePrisma;
  globalForPrisma.prisma = prisma;
}

/** True when DATABASE_URL looks like a real connection string, not a placeholder. */
export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL || process.env.DIRECT_URL || "";
  if (!/^postgres(ql)?:\/\//.test(url)) return false;
  if (url.includes("placeholder")) return false;
  return true;
}

/**
 * URL used by migrations. Supabase's pooler (port 6543) cannot run DDL, so
 * `prisma migrate` must use the direct connection.
 */
export function migrationUrl(): string | undefined {
  return process.env.DIRECT_URL || process.env.DATABASE_URL;
}
