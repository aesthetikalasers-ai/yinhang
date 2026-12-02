/**
 * Document store for the small JSON collections.
 *
 * Several features keep a whole collection in one document rather than a
 * relational table: support threads, the transfer approval queue, the audit
 * trail, per-client controls and the valuation history. Historically each of
 * them read and wrote a file under `.data/`, which works on a normal server but
 * not on a serverless host: the deployment bundle is read-only and `/tmp` is
 * per-instance, so messages and audit rows disappear between invocations.
 *
 * When `DATABASE_URL` is configured the same document is kept in Postgres
 * (`app_json_store`, one row per collection) and the file becomes the local
 * fallback. The table is created on first use, so a fresh database needs no
 * manual step.
 *
 * Concurrency note: a write replaces the whole document, exactly like the file
 * it replaces. Each module already serialises its own writes through a queue,
 * which is sufficient for a single instance; across instances the last writer
 * wins. Store relationally if you ever need per-row locking.
 */

import { promises as fs } from "node:fs";
import { isDatabaseConfigured, prisma } from "@/lib/db";
import { dataFile, ensureDataDir } from "./data-dir";

const TABLE = "app_json_store";

/** Keeps the historical file names (`.data/support-messages.json`) unchanged. */
function fileFor(scope: string): string {
  return dataFile(scope.endsWith(".json") ? scope : `${scope}.json`);
}

let tableReady: Promise<void> | null = null;

/** Postgres `undefined_table`; the only case that justifies creating the table. */
const UNDEFINED_TABLE = "42P01";

function isMissingTable(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  const message = error instanceof Error ? error.message : "";
  return code === UNDEFINED_TABLE || /relation "?app_json_store"? does not exist/i.test(message);
}

function ensureTable(): Promise<void> {
  if (!tableReady) {
    tableReady = prisma
      .$executeRawUnsafe(
        `CREATE TABLE IF NOT EXISTS ${TABLE} (
           scope      text PRIMARY KEY,
           payload    jsonb NOT NULL,
           updated_at timestamptz NOT NULL DEFAULT now()
         )`
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        // Allow the next call to retry instead of caching a transient failure.
        tableReady = null;
        throw error;
      });
  }
  return tableReady;
}

async function selectScope(scope: string): Promise<Array<{ payload: unknown }>> {
  return prisma.$queryRawUnsafe<Array<{ payload: unknown }>>(
    `SELECT payload FROM ${TABLE} WHERE scope = $1 LIMIT 1`,
    scope
  );
}

export async function readJson<T>(scope: string, fallback: T): Promise<T> {
  if (isDatabaseConfigured()) {
    try {
      let rows: Array<{ payload: unknown }>;
      try {
        // No DDL on the read path: `CREATE TABLE IF NOT EXISTS` still takes a
        // lock, and concurrent renders would queue behind it. The table is
        // created by the migration, or on the first write below.
        rows = await selectScope(scope);
      } catch (error) {
        if (!isMissingTable(error)) throw error;
        await ensureTable();
        rows = await selectScope(scope);
      }
      if (rows.length === 0) return fallback;
      const payload = rows[0].payload;
      // Some drivers hand `jsonb` back as text; both shapes are accepted.
      return (typeof payload === "string" ? JSON.parse(payload) : payload) as T;
    } catch (error) {
      console.error(`[json-store] read failed for "${scope}", falling back to file`, error);
    }
  }

  try {
    const raw = await fs.readFile(fileFor(scope), "utf8");
    return JSON.parse(raw) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw error;
  }
}

export async function writeJson<T>(scope: string, value: T): Promise<void> {
  if (isDatabaseConfigured()) {
    try {
      const upsert = () =>
        prisma.$executeRawUnsafe(
          `INSERT INTO ${TABLE} (scope, payload, updated_at)
           VALUES ($1, $2::jsonb, now())
           ON CONFLICT (scope)
           DO UPDATE SET payload = EXCLUDED.payload, updated_at = now()`,
          scope,
          JSON.stringify(value)
        );

      try {
        await upsert();
      } catch (error) {
        if (!isMissingTable(error)) throw error;
        await ensureTable();
        await upsert();
      }
      return;
    } catch (error) {
      console.error(`[json-store] write failed for "${scope}", falling back to file`, error);
    }
  }

  await ensureDataDir();
  await fs.writeFile(fileFor(scope), JSON.stringify(value, null, 2), "utf8");
}
