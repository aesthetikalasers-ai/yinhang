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
  const raw = process.env.DATABASE_URL ?? "";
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
