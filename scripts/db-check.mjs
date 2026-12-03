#!/usr/bin/env node
/**
 * Database connectivity check.
 *
 * Reports whether DATABASE_URL points at something usable and, if so, performs
 * a real round-trip. Run this before attempting migrations.
 *
 *   npm run db:check
 */

import { PrismaClient } from "@prisma/client";

/** Load .env so the CLI sees the same configuration as the app (and the other scripts). */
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

function maskUrl(raw) {
  try {
    const url = new URL(raw);
    const user = url.username ? `${url.username}@` : "";
    return `${url.protocol}//${user}${url.hostname}:${url.port || "5432"}${url.pathname}`;
  } catch {
    return "(unparseable)";
  }
}

async function main() {
  await loadEnv();
  const raw = process.env.DATABASE_URL || process.env.DIRECT_URL || "";
  const configured = /^postgres(ql)?:\/\//.test(raw) && !raw.includes("placeholder");

  console.log(`DATABASE_URL  ${raw ? maskUrl(raw) : "(not set)"}`);
  console.log(`looks usable  ${configured ? "yes" : "no"}`);

  if (!configured) {
    console.log("\nThe application is running on the file stores under .data/.");
    console.log("Provide a real DATABASE_URL (PostgreSQL) to enable the Prisma path.");
    return 1;
  }

  const prisma = new PrismaClient();
  try {
    await prisma.$connect();
    const [{ ok }] = await prisma.$queryRaw`SELECT 1 AS ok`;
    console.log(`connection    ok (SELECT 1 -> ${ok})`);

    const tables = await prisma.$queryRaw`
      SELECT count(*)::int AS count
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `;
    console.log(`public tables ${tables[0]?.count ?? 0}`);
    if ((tables[0]?.count ?? 0) === 0) {
      console.log("\nThe database is empty. Run: npx prisma migrate dev --name init_core");
    }
    return 0;
  } catch (error) {
    console.error(`connection    failed: ${error instanceof Error ? error.message : error}`);
    return 1;
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
