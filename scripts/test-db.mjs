#!/usr/bin/env node
/**
 * Run the database-backed tests against the database in `.env`.
 *
 *   npm run test:db
 *
 * The suite creates tagged probe clients and removes them afterwards, but it
 * still writes to a real database — point `DATABASE_URL` at a development or
 * disposable instance, never at production.
 */

import { spawnSync } from "node:child_process";

async function loadEnv() {
  const { readFile } = await import("node:fs/promises");
  const path = await import("node:path");
  try {
    const raw = await readFile(path.join(process.cwd(), ".env"), "utf8");
    for (const line of raw.split("\n")) {
      const match = /^([A-Z0-9_]+)="?(.*?)"?$/.exec(line.trim());
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
    }
  } catch {
    /* no .env */
  }
}

await loadEnv();

const url = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || process.env.DIRECT_URL || "";
if (!/^postgres(ql)?:\/\//.test(url) || url.includes("placeholder")) {
  console.error("test:db needs a real postgres URL (TEST_DATABASE_URL or DATABASE_URL in .env).");
  process.exit(1);
}

console.log(`test:db  ${new URL(url).hostname}:${new URL(url).port || "5432"}`);

const result = spawnSync(
  process.execPath,
  [
    "node_modules/vitest/vitest.mjs",
    "run",
    "src/lib/ledger/ledger.integration.test.ts",
    "src/lib/security/rate-limit.integration.test.ts",
    "src/lib/auth/store.contract.test.ts"
  ],
  {
    stdio: "inherit",
    env: { ...process.env, TEST_DATABASE_URL: url }
  }
);

process.exit(result.status ?? 1);
