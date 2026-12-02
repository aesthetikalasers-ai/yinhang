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

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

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
export function runtimeUrl(): string | undefined {
  return process.env.DIRECT_URL || process.env.DATABASE_URL;
}

const url = runtimeUrl();

export const prisma =
  globalForPrisma.prisma ?? (url ? new PrismaClient({ datasourceUrl: url }) : new PrismaClient());

if (process.env.NODE_ENV !== "production") {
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
