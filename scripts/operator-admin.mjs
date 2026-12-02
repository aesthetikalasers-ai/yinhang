#!/usr/bin/env node
/**
 * Operator account tooling for the back-office console.
 *
 *   node scripts/operator-admin.mjs add  --email ops@example.com --password "..." --name "Ops Desk"
 *   node scripts/operator-admin.mjs list
 *
 * Operator accounts live in `.data/operators.json`, separate from client users,
 * and use the same scrypt hash format as the rest of the application.
 */

import { randomBytes, randomUUID, scrypt as scryptCallback } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const DATA_FILE = path.join(process.cwd(), ".data", "operators.json");
const MIN_PASSWORD_LENGTH = 10;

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

async function readAll() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function writeAll(operators) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(operators, null, 2), "utf8");
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize("NFKC"), salt, 64);
  return `scrypt$${salt.toString("hex")}$${Buffer.from(key).toString("hex")}`;
}

function usage() {
  console.log(
    [
      "Usage:",
      "  node scripts/operator-admin.mjs list",
      '  node scripts/operator-admin.mjs add --email <email> --password "<password>" --name "Display Name"'
    ].join("\n")
  );
}

await loadEnv();

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  const createOperatorInDb = async (flagsArg, passwordHashArg) => {
    const prisma = await prismaClient();
    try {
      const email = String(flagsArg.email ?? "").trim().toLowerCase();
      const name = String(flagsArg.name ?? "").trim();
      const existing = await prisma.appOperator.findUnique({ where: { email } });
      if (existing) {
        console.error(`An operator with ${email} already exists.`);
        return 1;
      }
      await prisma.appOperator.create({
        data: { email, displayName: name, passwordHash: passwordHashArg }
      });
      console.log(`Created operator ${email} (${name})`);
      return 0;
    } finally {
      await prisma.$disconnect();
    }
  };

  if (databaseEnabled() && command === "list") {
    const prisma = await prismaClient();
    try {
      const rows = await prisma.appOperator.findMany({ orderBy: { createdAt: "asc" } });
      if (rows.length === 0) {
        console.log("No operators yet.");
        return 0;
      }
      console.log("EMAIL".padEnd(34) + "NAME".padEnd(24) + "CREATED");
      console.log("-".repeat(80));
      for (const row of rows) {
        console.log(
          String(row.email).padEnd(34) +
            String(row.displayName).padEnd(24) +
            new Date(row.createdAt).toISOString().slice(0, 10)
        );
      }
      return 0;
    } finally {
      await prisma.$disconnect();
    }
  }

  if (databaseEnabled() && command === "add") {
    const email = String(flags.email ?? "").trim().toLowerCase();
    const password = String(flags.password ?? "");
    const name = String(flags.name ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      console.error("A valid --email is required.");
      return 2;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      console.error(`--password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return 2;
    }
    if (name.length < 2) {
      console.error("A --name of at least 2 characters is required.");
      return 2;
    }
    return createOperatorInDb({ email, name }, await hashPassword(password));
  }

  const operators = await readAll();

  if (command === "list") {
    if (operators.length === 0) {
      console.log("No operators yet.");
      return 0;
    }
    console.log("EMAIL".padEnd(34) + "NAME".padEnd(24) + "CREATED");
    console.log("-".repeat(80));
    for (const operator of operators) {
      console.log(
        String(operator.email).padEnd(34) +
          String(operator.displayName).padEnd(24) +
          new Date(operator.createdAt).toISOString().slice(0, 10)
      );
    }
    return 0;
  }

  if (command === "add") {
    const email = String(flags.email ?? "").trim().toLowerCase();
    const password = String(flags.password ?? "");
    const name = String(flags.name ?? "").trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      console.error("A valid --email is required.");
      return 2;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      console.error(`--password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return 2;
    }
    if (name.length < 2) {
      console.error("A --name of at least 2 characters is required.");
      return 2;
    }
    if (operators.some((item) => item.email === email)) {
      console.error(`An operator with ${email} already exists.`);
      return 1;
    }

    const operator = {
      id: randomUUID(),
      email,
      displayName: name,
      passwordHash: await hashPassword(password),
      createdAt: new Date().toISOString()
    };

    await writeAll([...operators, operator]);
    console.log(`Created operator ${email} (${name})`);
    return 0;
  }

  usage();
  return 2;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
