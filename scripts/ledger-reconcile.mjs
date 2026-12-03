#!/usr/bin/env node
/**
 * Ledger reconciliation.
 *
 * Verifies the invariant the posting layer is supposed to guarantee:
 *   1. every account's `balance` equals DEBIT minus CREDIT over its postings;
 *   2. every journal entry's debits equal its credits;
 *   3. no journal entry exists without postings.
 *
 * Exit code 1 means the ledger is inconsistent, so this can run from a cron job
 * or a deploy gate:
 *
 *   npm run ledger:reconcile
 */

import { PrismaClient } from "@prisma/client";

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

const prisma = new PrismaClient();

const ACCOUNT_SQL = `
  SELECT a."id",
         a."ownerId",
         a."maskedNumber",
         a."currency",
         a."balance"::text AS "balance",
         COALESCE(SUM(CASE WHEN p."direction" = 'DEBIT' THEN p."amount" ELSE -p."amount" END), 0)::text AS "postings"
  FROM "app_bank_accounts" a
  LEFT JOIN "app_postings" p ON p."accountId" = a."id"
  GROUP BY a."id"
  HAVING a."balance" <> COALESCE(SUM(CASE WHEN p."direction" = 'DEBIT' THEN p."amount" ELSE -p."amount" END), 0)
  ORDER BY a."id"
`;

const ENTRY_SQL = `
  SELECT e."id",
         e."reference",
         e."kind"::text AS "kind",
         SUM(CASE WHEN p."direction" = 'DEBIT' THEN p."amount" ELSE -p."amount" END)::text AS "difference"
  FROM "app_ledger_entries" e
  JOIN "app_postings" p ON p."entryId" = e."id"
  GROUP BY e."id"
  HAVING SUM(CASE WHEN p."direction" = 'DEBIT' THEN p."amount" ELSE -p."amount" END) <> 0
  ORDER BY e."reference"
`;

const EMPTY_ENTRY_SQL = `
  SELECT e."id", e."reference", e."kind"::text AS "kind"
  FROM "app_ledger_entries" e
  WHERE NOT EXISTS (SELECT 1 FROM "app_postings" p WHERE p."entryId" = e."id")
  ORDER BY e."reference"
`;

async function main() {
  await loadEnv();
  const raw = process.env.DATABASE_URL || process.env.DIRECT_URL || "";
  if (!/^postgres(ql)?:\/\//.test(raw) || raw.includes("placeholder")) {
    console.log("ledger: no database configured; the file store has no postings to reconcile.");
    return 0;
  }

  const [accounts, entries, empty] = await Promise.all([
    prisma.$queryRawUnsafe(ACCOUNT_SQL),
    prisma.$queryRawUnsafe(ENTRY_SQL),
    prisma.$queryRawUnsafe(EMPTY_ENTRY_SQL)
  ]);

  const posted = await prisma.appPosting.count();
  const journal = await prisma.appLedgerEntry.count();
  console.log(`ledger        ${journal} entries / ${posted} postings`);

  if (entries.length > 0) {
    console.error(`unbalanced    ${entries.length} journal entr${entries.length === 1 ? "y" : "ies"}`);
    for (const row of entries.slice(0, 20)) console.error("  ", row);
  }

  if (empty.length > 0) {
    console.error(`empty entries ${empty.length}`);
    for (const row of empty.slice(0, 20)) console.error("  ", row);
  }

  if (accounts.length > 0) {
    console.error(`mismatched    ${accounts.length} account balance(s)`);
    for (const row of accounts.slice(0, 20)) console.error("  ", row);
  }

  if (entries.length === 0 && empty.length === 0 && accounts.length === 0) {
    console.log("result        balanced");
    return 0;
  }

  console.error("result        INCONSISTENT");
  return 1;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
