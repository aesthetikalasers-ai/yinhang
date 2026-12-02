#!/usr/bin/env node
/**
 * Configure the database from a single connection string.
 *
 * Supabase exposes several URLs and it is easy to pick the wrong one. This
 * script takes whichever PostgreSQL URI you paste, derives the pooled and
 * direct variants, writes them to `.env`, then tests the connection.
 *
 *   npm run db:setup -- --url "postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
 *
 * Accepts, in order of preference:
 *   - the session/direct pooler URI (port 5432)
 *   - the transaction pooler URI (port 6543)
 *   - the legacy db.<ref>.supabase.co URI
 */

import { promises as fs } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const ENV_FILE = path.join(process.cwd(), ".env");

function parseArgs(argv) {
  const flags = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[index + 1];
    if (next && !next.startsWith("--")) {
      flags[key] = next;
      index += 1;
    } else {
      flags[key] = "true";
    }
  }
  return flags;
}

function derive(url) {
  const parsed = new URL(url);
  if (!/^postgres(ql)?:$/.test(parsed.protocol)) {
    throw new Error("Expected a postgresql:// connection string.");
  }

  const host = parsed.hostname;

  // Pooler host: aws-0-<region>.pooler.supabase.com
  if (host.endsWith(".pooler.supabase.com")) {
    const direct = new URL(url);
    direct.port = "5432";
    direct.searchParams.delete("pgbouncer");

    const pooled = new URL(url);
    pooled.port = "6543";
    pooled.searchParams.set("pgbouncer", "true");

    return {
      databaseUrl: pooled.toString(),
      directUrl: direct.toString(),
      note: `pooler host detected (${host})`
    };
  }

  // Legacy direct host: db.<ref>.supabase.co — migrations only, IPv6-only DNS.
  if (/^db\.[a-z0-9]+\.supabase\.co$/.test(host)) {
    const direct = new URL(url);
    direct.port = "5432";
    return {
      databaseUrl: direct.toString(),
      directUrl: direct.toString(),
      note: `legacy direct host detected (${host}); resolves over IPv6 only`
    };
  }

  return {
    databaseUrl: url,
    directUrl: url,
    note: `host ${host} is not a Supabase pooler; using it for both`
  };
}

async function writeEnv(databaseUrl, directUrl) {
  let text = "";
  try {
    text = await fs.readFile(ENV_FILE, "utf8");
  } catch {
    text = "";
  }

  const set = (source, key, value) => {
    const line = `${key}="${value}"`;
    const pattern = new RegExp(`^${key}=.*$`, "m");
    return pattern.test(source) ? source.replace(pattern, line) : `${source.replace(/\s*$/, "")}\n${line}\n`;
  };

  let next = text;
  next = set(next, "DATABASE_URL", databaseUrl);
  next = set(next, "DIRECT_URL", directUrl);

  if (!/^AUTH_SECRET=/m.test(next)) {
    const { randomBytes } = await import("node:crypto");
    next = set(next, "AUTH_SECRET", randomBytes(32).toString("hex"));
  }

  await fs.writeFile(ENV_FILE, next.replace(/\n{3,}/g, "\n\n"), "utf8");
}

const mask = (raw) => {
  try {
    const url = new URL(raw);
    return `${url.protocol}//${url.username ? url.username + ":****@" : ""}${url.hostname}:${url.port}${url.pathname}`;
  } catch {
    return "(unparseable)";
  }
};

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  const url = String(flags.url ?? "").trim();

  if (!url) {
    console.error('Missing --url "postgresql://..."');
    console.error("\nCopy it from Supabase: Project Settings -> Database -> Connection string -> URI");
    return 2;
  }

  let derived;
  try {
    derived = derive(url);
  } catch (error) {
    console.error(`Invalid connection string: ${error.message}`);
    return 2;
  }

  console.log(`source        ${derived.note}`);
  console.log(`DATABASE_URL  ${mask(derived.databaseUrl)}`);
  console.log(`DIRECT_URL    ${mask(derived.directUrl)}`);

  process.env.DATABASE_URL = derived.databaseUrl;
  process.env.DIRECT_URL = derived.directUrl;
  const prisma = new PrismaClient();

  try {
    await prisma.$connect();
    const [{ ok }] = await prisma.$queryRaw`SELECT 1 AS ok`;
    const [{ count }] = await prisma.$queryRaw`
      SELECT count(*)::int AS count
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `;
    console.log(`connection    ok (SELECT 1 -> ${ok})`);
    console.log(`public tables ${count}`);
  } catch (error) {
    console.error(`connection    failed: ${error.message}`);
    console.error("\nNothing was written to .env. Check the password and the host.");
    return 1;
  } finally {
    await prisma.$disconnect();
  }

  await writeEnv(derived.databaseUrl, derived.directUrl);
  console.log(`\nWritten to .env  ${ENV_FILE}`);
  console.log("Next:  npx prisma migrate deploy");
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
