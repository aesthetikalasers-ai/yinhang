#!/usr/bin/env node
/**
 * Configure the Supabase database connection.
 *
 * Two modes:
 *
 *   1. You have the full URI (Dashboard -> Connect -> URI):
 *        npm run db:setup -- --url "postgresql://postgres.<ref>:<pw>@...:5432/postgres"
 *
 *   2. You only have the database password:
 *        npm run db:setup -- --password "<pw>" [--ref <project-ref>]
 *      The script finds which pooler host owns the project by speaking the
 *      PostgreSQL handshake and looking for the tenant, then derives both URLs.
 *
 * Nothing is written to `.env` unless the connection is verified.
 */

import { promises as fs } from "node:fs";
import net from "node:net";
import path from "node:path";
import tls from "node:tls";
import { PrismaClient } from "@prisma/client";

const ENV_FILE = path.join(process.cwd(), ".env");
const DEFAULT_REF = "wsoetrqzznasiqpzfwkp";
const DEFAULT_REGION = "us-east-1";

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

function startupMessage(user, database) {
  const params = Buffer.from(`user\0${user}\0database\0${database}\0\0`, "utf8");
  const head = Buffer.alloc(4);
  head.writeInt32BE(params.length + 8, 0);
  const code = Buffer.alloc(4);
  code.writeInt32BE(196608, 0);
  return Buffer.concat([head, code, params]);
}

/** Does this pooler host own the tenant? "tenant" when it asks for a password. */
function probeHost(host, ref) {
  return new Promise((resolve) => {
    let done = false;
    const socket = net.connect({ host, port: 5432, timeout: 5000 });
    let secure = null;

    const finish = (verdict) => {
      if (done) return;
      done = true;
      try {
        secure?.destroy();
        socket.destroy();
      } catch {
        /* ignore */
      }
      resolve(verdict);
    };

    socket.on("connect", () => {
      const request = Buffer.alloc(8);
      request.writeInt32BE(8, 0);
      request.writeInt32BE(80877103, 4);
      socket.write(request);
    });

    socket.on("data", (chunk) => {
      if (chunk[0] === 0x53 && !secure) {
        secure = tls.connect({ socket, servername: host, rejectUnauthorized: false }, () => {
          secure.write(startupMessage(`postgres.${ref}`, "postgres"));
        });
        secure.on("data", (payload) => {
          const type = String.fromCharCode(payload[0]);
          if (type === "R") finish("tenant");
          else if (type === "E") finish("none");
        });
        secure.on("error", () => finish("none"));
        return;
      }
      if (chunk[0] === 0x4e) finish("none");
    });

    socket.on("timeout", () => finish("none"));
    socket.on("error", () => finish("none"));
  });
}

async function discoverHost(ref, region) {
  const candidates = ["aws-2", "aws-1", "aws-0", "aws-3"].map(
    (prefix) => `${prefix}-${region}.pooler.supabase.com`
  );
  for (const host of candidates) {
    process.stdout.write(`probing ${host} ... `);
    const verdict = await probeHost(host, ref);
    console.log(verdict === "tenant" ? "tenant found" : "no tenant");
    if (verdict === "tenant") return host;
  }
  return null;
}

/**
 * The app runs on the session-mode connection (5432) because the ledger relies on
 * interactive transactions, which the transaction pooler (6543) cannot keep on a
 * single backend under load. The pooled URL is still written for serverless
 * deployments that only issue single statements.
 */
function buildUrls(host, ref, password) {
  const user = encodeURIComponent(`postgres.${ref}`);
  const pass = encodeURIComponent(password);
  const base = `postgresql://${user}:${pass}@${host}`;
  return {
    databaseUrl: `${base}:6543/postgres?pgbouncer=true&sslmode=require`,
    directUrl: `${base}:5432/postgres?sslmode=require`
  };
}

function deriveFromUri(url) {
  const parsed = new URL(url);
  if (!/^postgres(ql)?:$/.test(parsed.protocol)) {
    throw new Error("Expected a postgresql:// connection string.");
  }
  if (parsed.hostname.endsWith(".pooler.supabase.com")) {
    const direct = new URL(url);
    direct.port = "5432";
    direct.searchParams.delete("pgbouncer");
    const pooled = new URL(url);
    pooled.port = "6543";
    pooled.searchParams.set("pgbouncer", "true");
    return { databaseUrl: pooled.toString(), directUrl: direct.toString() };
  }
  return { databaseUrl: url, directUrl: url };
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
    return pattern.test(source)
      ? source.replace(pattern, line)
      : `${source.replace(/\s*$/, "")}\n${line}\n`;
  };

  let next = set(text, "DATABASE_URL", databaseUrl);
  next = set(next, "DIRECT_URL", directUrl);
  if (!/^AUTH_SECRET=/m.test(next)) {
    const { randomBytes } = await import("node:crypto");
    next = set(next, "AUTH_SECRET", randomBytes(32).toString("hex"));
  }
  await fs.writeFile(ENV_FILE, next.replace(/\n{3,}/g, "\n\n"), "utf8");
}

const mask = (raw) => raw.replace(/\/\/([^:]+):([^@]+)@/, "//$1:****@");

async function verify(databaseUrl) {
  const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
  try {
    await prisma.$connect();
    const rows = await prisma.$queryRaw`
      SELECT current_database() AS db, count(t.*)::int AS tables
      FROM information_schema.tables t
      WHERE t.table_schema = 'public'
    `;
    return { ok: true, db: rows[0]?.db, tables: rows[0]?.tables ?? 0 };
  } catch (error) {
    return { ok: false, error: String(error?.message ?? error).split("\n").filter(Boolean).pop() };
  } finally {
    await prisma.$disconnect().catch(() => {});
  }
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  const ref = String(flags.ref ?? DEFAULT_REF);
  const region = String(flags.region ?? DEFAULT_REGION);
  const password = flags.password ? String(flags.password) : null;
  const url = flags.url ? String(flags.url).trim() : null;

  let urls;
  if (url) {
    urls = deriveFromUri(url);
  } else if (password) {
    const host = await discoverHost(ref, region);
    if (!host) {
      console.error(`\nNo pooler host in ${region} owns project ${ref}.`);
      console.error("Try: npm run db:setup -- --password \"...\" --region <your-region>");
      return 1;
    }
    console.log(`\nhost          ${host}`);
    urls = buildUrls(host, ref, password);
  } else {
    console.error("Usage:");
    console.error('  npm run db:setup -- --password "<database password>" [--ref <project-ref>]');
    console.error('  npm run db:setup -- --url "postgresql://..."');
    return 2;
  }

  console.log(`DATABASE_URL  ${mask(urls.databaseUrl)}`);
  console.log(`DIRECT_URL    ${mask(urls.directUrl)}`);

  process.stdout.write("verifying ... ");
  const result = await verify(urls.directUrl);
  if (!result.ok) {
    console.log("failed");
    if (!url && password) {
      console.error(
        "\nThe project was found on this host but the password was rejected.\n" +
          "Check the database password (Supabase: Project Settings -> Database -> Reset database password)."
      );
    } else {
      console.error(`\n${result.error}`);
    }
    console.error("\nNothing was written to .env.");
    return 1;
  }
  console.log(`ok (database "${result.db}", ${result.tables} public table(s))`);

  await writeEnv(urls.databaseUrl, urls.directUrl);
  console.log(`\nWritten to .env: ${ENV_FILE}`);
  console.log(result.tables === 0 ? "Next:  npx prisma migrate deploy" : "Next:  npm run build");
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
