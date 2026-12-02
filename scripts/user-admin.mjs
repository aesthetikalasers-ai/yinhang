#!/usr/bin/env node
/**
 * Operator tooling for client accounts.
 *
 * This is the back-office side of the freeze feature: it edits the same
 * account records the portal reads, so a freeze takes effect on the client's
 * next request without touching the frontend.
 *
 *   node scripts/user-admin.mjs list
 *   node scripts/user-admin.mjs freeze   --email <email> --reason "reason text"
 *   node scripts/user-admin.mjs unfreeze --email <email>
 */

import { promises as fs } from "node:fs";
import path from "node:path";

const DATA_FILE = path.join(process.cwd(), ".data", "users.json");
const normaliseEmail = (value) => String(value ?? "").trim().toLowerCase();

/** True when the app is running against PostgreSQL rather than the JSON files. */
/** Load .env so the CLI sees the same configuration as the app. */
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

function databaseEnabled() {
  const url = process.env.DATABASE_URL ?? "";
  return /^postgres(ql)?:\/\//.test(url) && !url.includes("placeholder");
}

async function prismaClient() {
  const { PrismaClient } = await import("@prisma/client");
  return new PrismaClient();
}


function parseArgs(argv) {
  const [command, ...rest] = argv;
  const flags = {};
  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = rest[index + 1];
    if (next && !next.startsWith("--")) {
      flags[key] = next;
      index += 1;
    } else {
      flags[key] = "true";
    }
  }
  return { command, flags };
}

async function readUsers() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function writeUsers(users) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(users, null, 2), "utf8");
}

function usage() {
  console.log(
    [
      "Usage:",
      "  node scripts/user-admin.mjs list",
      '  node scripts/user-admin.mjs freeze   --email <email> --reason "reason text"',
      "  node scripts/user-admin.mjs unfreeze --email <email>"
    ].join("\n")
  );
}

await loadEnv();

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));

  if (!command || command === "help" || command === "--help") {
    usage();
    return 0;
  }

  if (databaseEnabled()) {
    const prisma = await prismaClient();
    try {
      if (command === "list") {
        const rows = await prisma.appAccount.findMany({ orderBy: { createdAt: "desc" } });
        if (rows.length === 0) {
          console.log("No accounts yet.");
          return 0;
        }
        console.log("EMAIL".padEnd(32) + "CLIENT".padEnd(15) + "STATUS".padEnd(8) + "REASON");
        console.log("-".repeat(88));
        for (const row of rows) {
          const status = row.status === "SUSPENDED" ? "frozen" : "active";
          console.log(
            String(row.email).padEnd(32) +
              String(row.clientNumber ?? "-").padEnd(15) +
              status.padEnd(8) +
              (row.frozenReason ?? "")
          );
        }
        return 0;
      }

      const email = normaliseEmail(flags.email);
      if (!email) {
        console.error("Missing --email");
        usage();
        return 2;
      }

      const user = await prisma.appAccount.findUnique({ where: { email } });
      if (!user) {
        console.error(`No account found for ${email}`);
        return 1;
      }

      if (command === "freeze") {
        const reason = String(flags.reason ?? "").trim();
        if (!reason) {
          console.error('Missing --reason "..."');
          usage();
          return 2;
        }
        await prisma.appAccount.update({
          where: { id: user.id },
          data: { status: "SUSPENDED", frozenReason: reason, frozenAt: new Date() }
        });
        console.log(`Frozen  ${user.email} (${user.clientNumber})`);
        console.log(`Reason  ${reason}`);
        return 0;
      }

      if (command === "unfreeze") {
        await prisma.appAccount.update({
          where: { id: user.id },
          data: { status: "ACTIVE", frozenReason: null, frozenAt: null }
        });
        console.log(`Unfrozen ${user.email} (${user.clientNumber})`);
        return 0;
      }

      console.error(`Unknown command: ${command}`);
      usage();
      return 2;
    } finally {
      await prisma.$disconnect();
    }
  }

  const users = await readUsers();

  if (command === "list") {
    if (users.length === 0) {
      console.log("No accounts yet.");
      return 0;
    }
    console.log("EMAIL".padEnd(32) + "CLIENT".padEnd(15) + "STATUS".padEnd(8) + "REASON");
    console.log("-".repeat(88));
    for (const user of users) {
      const status = user.status === "frozen" ? "frozen" : "active";
      console.log(
        String(user.email).padEnd(32) +
          String(user.clientNumber ?? "-").padEnd(15) +
          status.padEnd(8) +
          (user.frozenReason ?? "")
      );
    }
    return 0;
  }

  const email = normaliseEmail(flags.email);
  if (!email) {
    console.error("Missing --email");
    usage();
    return 2;
  }

  const index = users.findIndex((user) => normaliseEmail(user.email) === email);
  if (index === -1) {
    console.error(`No account found for ${email}`);
    return 1;
  }
  const user = users[index];

  if (command === "freeze") {
    const reason = String(flags.reason ?? "").trim();
    if (!reason) {
      console.error('Missing --reason "..."');
      usage();
      return 2;
    }
    users[index] = {
      ...user,
      status: "frozen",
      frozenReason: reason,
      frozenAt: new Date().toISOString()
    };
    await writeUsers(users);
    console.log(`Frozen  ${user.email} (${user.clientNumber})`);
    console.log(`Reason  ${reason}`);
    return 0;
  }

  if (command === "unfreeze") {
    users[index] = { ...user, status: "active", frozenReason: null, frozenAt: null };
    await writeUsers(users);
    console.log(`Unfrozen ${user.email} (${user.clientNumber})`);
    return 0;
  }

  console.error(`Unknown command: ${command}`);
  usage();
  return 2;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
