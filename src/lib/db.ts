/**
 * Prisma client singleton.
 *
 * The application currently persists through the file stores in
 * `src/lib/auth/store.ts`, `src/lib/ledger/store.ts` and
 * `src/lib/operator/store.ts`. This module is the seam for moving those onto
 * the reviewed PostgreSQL schema:
 *
 *   1. point DATABASE_URL at a real database
 *   2. run `npm run db:check` to confirm connectivity
 *   3. `npx prisma migrate dev --name init_core`
 *   4. reimplement the three stores against this client — callers do not change
 *
 * It is intentionally unused by the running app until that migration happens.
 */

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/** True when DATABASE_URL looks like a real connection string, not a placeholder. */
export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL ?? "";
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
