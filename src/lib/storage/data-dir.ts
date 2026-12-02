/**
 * Where the JSON file stores keep their data.
 *
 * On a normal server (and in local development) that is `.data/` at the project
 * root. Serverless hosts such as Vercel mount the deployment bundle read-only,
 * so writing to the project root throws `EROFS`/`EPERM` and every write-backed
 * feature (support messages, transfer requests, audit trail, client controls,
 * valuations) would fail at runtime. In that situation we fall back to the
 * writable temporary directory instead of crashing.
 *
 * The temporary fallback is per-instance and does not survive a cold start. For
 * durable storage on a serverless host, configure `DATABASE_URL` (the Prisma
 * backed stores) and a persistent bucket/shared store for these features.
 */

import { promises as fs, accessSync, constants } from "node:fs";
import os from "node:os";
import path from "node:path";

const FALLBACK_DIR = path.join(os.tmpdir(), "private-bank-data");

function canWrite(directory: string): boolean {
  try {
    accessSync(directory, constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function resolveDataDir(): string {
  const configured = process.env.DATA_DIR?.trim();
  if (configured) return path.resolve(configured);

  const local = path.join(process.cwd(), ".data");
  if (canWrite(local)) return local;

  try {
    accessSync(process.cwd(), constants.W_OK);
    return local;
  } catch {
    return FALLBACK_DIR;
  }
}

const DATA_DIR = resolveDataDir();

export function getDataDir(): string {
  return DATA_DIR;
}

export function dataFile(name: string): string {
  return path.join(DATA_DIR, name);
}

/** Create the directory on first write; harmless when it already exists. */
export async function ensureDataDir(): Promise<string> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  return DATA_DIR;
}

/** True when the file stores are running from the temporary fallback. */
export const usingTemporaryDataDir = DATA_DIR === FALLBACK_DIR;
