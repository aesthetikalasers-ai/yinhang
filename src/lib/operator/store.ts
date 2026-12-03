/**
 * Operator accounts for the back-office console.
 *
 * Deliberately separate from client users: different file, different cookie,
 * different signing key. An operator session can never reach the client area
 * and a client session can never reach the console.
 */

import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getDataDir } from "@/lib/storage/data-dir";

export type Operator = {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  createdAt: string;
};

const DATA_DIR = getDataDir();
const DATA_FILE = path.join(DATA_DIR, "operators.json");

let queue: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readAll(): Promise<Operator[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Operator[]) : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeAll(operators: Operator[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(operators, null, 2), "utf8");
}

export function normalizeOperatorEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Operator credentials supplied by the deployment environment.
 *
 * A serverless host has no writable data directory, so a seat created by
 * `operator:add` cannot be relied on. When `ADMIN_EMAIL` and `ADMIN_PASSWORD`
 * are set, the console authenticates against them and the operator identity is
 * derived from the email, so it resolves on every instance without persisting
 * anything. The password is checked at sign-in only; no hash is stored here.
 */
export function environmentOperator(): Operator | null {
  const email = normalizeOperatorEmail(process.env.ADMIN_EMAIL ?? "");
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || !password) return null;

  const id = `env-${createHash("sha256").update(email).digest("hex").slice(0, 24)}`;
  return {
    id,
    email,
    displayName: process.env.ADMIN_NAME?.trim() || "运营管理员",
    passwordHash: "",
    createdAt: "1970-01-01T00:00:00.000Z"
  };
}

async function fileFindOperatorByEmail(email: string): Promise<Operator | null> {
  const target = normalizeOperatorEmail(email);
  const operators = await readAll();
  return operators.find((item) => item.email === target) ?? null;
}

async function fileFindOperatorById(id: string): Promise<Operator | null> {
  const operators = await readAll();
  return operators.find((item) => item.id === id) ?? null;
}

async function fileListOperators(): Promise<Operator[]> {
  return readAll();
}

function fileCreateOperator(input: {
  email: string;
  displayName: string;
  passwordHash: string;
}): Promise<Operator> {
  return locked(async () => {
    const operators = await readAll();
    const email = normalizeOperatorEmail(input.email);
    if (operators.some((item) => item.email === email)) throw new Error("EMAIL_TAKEN");

    const operator: Operator = {
      id: randomUUID(),
      email,
      displayName: input.displayName,
      passwordHash: input.passwordHash,
      createdAt: new Date().toISOString()
    };

    await writeAll([...operators, operator]);
    return operator;
  });
}

// ---------------------------------------------------------------------------
// Backend selection
// ---------------------------------------------------------------------------

function databaseEnabled(): boolean {
  const url = process.env.DATABASE_URL || process.env.DIRECT_URL || "";
  return /^postgres(ql)?:\/\//.test(url) && !url.includes("placeholder");
}

const dbStore = () => import("./store-db");

export async function findOperatorByEmail(email: string): Promise<Operator | null> {
  const fromEnvironment = environmentOperator();
  if (fromEnvironment && fromEnvironment.email === normalizeOperatorEmail(email)) return fromEnvironment;
  if (databaseEnabled()) return (await dbStore()).findOperatorByEmail(normalizeOperatorEmail(email));
  return fileFindOperatorByEmail(email);
}

export async function findOperatorById(id: string): Promise<Operator | null> {
  const fromEnvironment = environmentOperator();
  if (fromEnvironment && fromEnvironment.id === id) return fromEnvironment;
  if (databaseEnabled()) return (await dbStore()).findOperatorById(id);
  return fileFindOperatorById(id);
}

export async function listOperators(): Promise<Operator[]> {
  if (databaseEnabled()) return (await dbStore()).listOperators();
  return fileListOperators();
}

export async function createOperator(input: {
  email: string;
  displayName: string;
  passwordHash: string;
}): Promise<Operator> {
  if (databaseEnabled()) return (await dbStore()).createOperator(input);
  return fileCreateOperator(input);
}
