/**
 * User records for the sign-in flow.
 *
 * Storage is a JSON file under `.data/` so the application runs without a
 * database server. The interface is deliberately narrow (find / create /
 * touch) so it can be reimplemented against the existing Prisma `User` model
 * without touching callers.
 */

import { randomBytes, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getDataDir } from "@/lib/storage/data-dir";
import { ensureStarterNotices, localeForPreferredLanguage } from "@/lib/notification/store";

export type UserStatus = "active" | "frozen";

/** Identity verification state, edited from the operator console. */
export type KycStatus = "not_started" | "pending" | "verified" | "rejected";

export type StoredUser = {
  id: string;
  email: string;
  /** Null until the emailed verification link is consumed. */
  emailVerifiedAt: string | null;
  displayName: string;
  passwordHash: string;
  clientNumber: string;
  createdAt: string;
  lastLoginAt: string | null;
  /** Set by the operator tooling; enforced on every request. */
  status: UserStatus;
  /** Shown verbatim to the client in the blocking dialog. */
  frozenReason: string | null;
  frozenAt: string | null;
  /** Profile fields maintained from the console; null means not collected. */
  mobile: string | null;
  dateOfBirth: string | null;
  nationality: string | null;
  countryOfResidence: string | null;
  /** Display name of the dedicated support agent assigned to this client. */
  supportAgent: string | null;
  riskProfile: string | null;
  preferredLanguage: string;
  kycStatus: KycStatus;
};

/** Editable subset of a client record. Omitted keys are left untouched. */
export type UserProfilePatch = Partial<{
  email: string;
  displayName: string;
  mobile: string | null;
  dateOfBirth: string | null;
  nationality: string | null;
  countryOfResidence: string | null;
  supportAgent: string | null;
  riskProfile: string | null;
  preferredLanguage: string;
  kycStatus: KycStatus;
}>;

const DATA_DIR = getDataDir();
const DATA_FILE = path.join(DATA_DIR, "users.json");

/** Serialise writes so two concurrent registrations cannot clobber the file. */
let queue: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

/** Records written before a feature existed get its default value. */
function withDefaults(user: StoredUser): StoredUser {
  // Records created before the advisor→support-agent rename kept the name in
  // `advisor`. Read it once so an existing deployment keeps its assignments,
  // then write only the new key.
  const legacy = user as StoredUser & { advisor?: string | null };
  const { advisor: legacyAgent, ...rest } = legacy;
  return {
    ...rest,
    // Records written before verification existed are treated as verified:
    // otherwise a deploy would lock every existing client out.
    emailVerifiedAt: user.emailVerifiedAt ?? user.createdAt,
    status: user.status === "frozen" ? "frozen" : "active",
    frozenReason: user.frozenReason ?? null,
    frozenAt: user.frozenAt ?? null,
    mobile: user.mobile ?? null,
    dateOfBirth: user.dateOfBirth ?? null,
    nationality: user.nationality ?? null,
    countryOfResidence: user.countryOfResidence ?? null,
    supportAgent: user.supportAgent ?? legacyAgent ?? null,
    riskProfile: user.riskProfile ?? null,
    preferredLanguage: user.preferredLanguage ?? "English",
    kycStatus: user.kycStatus ?? "not_started"
  };
}

async function readAll(): Promise<StoredUser[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredUser[]).map(withDefaults) : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeAll(users: StoredUser[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(users, null, 2), "utf8");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function generateClientNumber(existing: Set<string>): string {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const suffix = randomBytes(2).readUInt16BE(0).toString().padStart(5, "0").slice(-4);
    const candidate = `PB-${year}-${suffix}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `PB-${year}-${Date.now().toString().slice(-4)}`;
}

async function fileFindUserByEmail(email: string): Promise<StoredUser | null> {
  const target = normalizeEmail(email);
  const users = await readAll();
  return users.find((user) => user.email === target) ?? null;
}

async function fileFindUserById(id: string): Promise<StoredUser | null> {
  const users = await readAll();
  return users.find((user) => user.id === id) ?? null;
}

function fileCreateUser(input: {
  email: string;
  displayName: string;
  passwordHash: string;
  preferredLanguage?: string;
}): Promise<StoredUser> {
  return locked(async () => {
    const users = await readAll();
    if (users.some(user => user.displayName.trim().toLowerCase() === input.displayName.toLowerCase())) {
      throw new Error("IDENTITY_TAKEN");
    }
    const email = normalizeEmail(input.email);
    if (users.some((user) => normalizeEmail(user.email) === email)) {
      throw new Error("EMAIL_TAKEN");
    }

    const user: StoredUser = {
      id: randomUUID(),
      email,
      // Opening the account records the address as confirmed.
      emailVerifiedAt: new Date().toISOString(),
      displayName: input.displayName,
      passwordHash: input.passwordHash,
      clientNumber: generateClientNumber(new Set(users.map((item) => item.clientNumber))),
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
      status: "active",
      frozenReason: null,
      frozenAt: null,
      mobile: null,
      dateOfBirth: null,
      nationality: null,
      countryOfResidence: null,
      supportAgent: null,
      riskProfile: null,
      preferredLanguage: input.preferredLanguage ?? "English",
      kycStatus: "not_started"
    };

    await writeAll([...users, user]);

    // Same two standing notices the database path issues.
    await ensureStarterNotices(user.id, localeForPreferredLanguage(user.preferredLanguage)).catch(
      () => undefined
    );

    return user;
  });
}

function fileRecordLogin(id: string): Promise<void> {
  return locked(async () => {
    const users = await readAll();
    const next = users.map((user) =>
      user.id === id ? { ...user, lastLoginAt: new Date().toISOString() } : user
    );
    await writeAll(next);
  });
}


/** Client records exposed to the operator console. */

async function fileListUsers(): Promise<StoredUser[]> {
  return readAll();
}

function fileSetUserFrozen(userId: string, reason: string): Promise<StoredUser | null> {
  return locked(async () => {
    const users = await readAll();
    const index = users.findIndex((user) => user.id === userId);
    if (index === -1) return null;

    users[index] = {
      ...users[index],
      status: "frozen",
      frozenReason: reason,
      frozenAt: new Date().toISOString()
    };
    await writeAll(users);
    return users[index];
  });
}

function fileSetUserActive(userId: string): Promise<StoredUser | null> {
  return locked(async () => {
    const users = await readAll();
    const index = users.findIndex((user) => user.id === userId);
    if (index === -1) return null;

    users[index] = { ...users[index], status: "active", frozenReason: null, frozenAt: null };
    await writeAll(users);
    return users[index];
  });
}

function fileUpdateUserProfile(userId: string, patch: UserProfilePatch): Promise<StoredUser | null> {
  return locked(async () => {
    const users = await readAll();
    const index = users.findIndex((user) => user.id === userId);
    if (index === -1) return null;

    if (patch.displayName && users.some(user => user.id !== userId &&
      user.displayName.trim().toLowerCase() === patch.displayName?.toLowerCase())) {
      throw new Error("IDENTITY_TAKEN");
    }
    const nextEmail = patch.email?.trim() ? normalizeEmail(patch.email) : undefined;
    if (nextEmail && users.some((user) => normalizeEmail(user.email) === nextEmail && user.id !== userId)) {
      throw new Error("EMAIL_TAKEN");
    }

    // An empty email field means "left unchanged"; without this the spread below
    // would overwrite a verified address with an empty string.
    const rest: UserProfilePatch = { ...patch };
    delete rest.email;
    const emailChanged = Boolean(nextEmail && nextEmail !== users[index].email);
    const updated: StoredUser = {
      ...users[index],
      ...rest,
      ...(nextEmail ? { email: nextEmail } : {}),
      // A changed address must be proven again before it can receive resets.
      ...(emailChanged ? { emailVerifiedAt: new Date().toISOString() } : {})
    };
    users[index] = updated;
    await writeAll(users);
    return updated;
  });
}

function fileSetUserPassword(userId: string, passwordHash: string): Promise<boolean> {
  return locked(async () => {
    const users = await readAll();
    const index = users.findIndex((user) => user.id === userId);
    if (index === -1) return false;
    users[index] = { ...users[index], passwordHash };
    await writeAll(users);
    return true;
  });
}

function fileSetEmailVerified(userId: string, verifiedAt: string): Promise<boolean> {
  return locked(async () => {
    const users = await readAll();
    const index = users.findIndex((user) => user.id === userId);
    if (index === -1) return false;
    users[index] = { ...users[index], emailVerifiedAt: verifiedAt };
    await writeAll(users);
    return true;
  });
}

// ---------------------------------------------------------------------------
// Backend selection
//
// The application runs on JSON files under `.data/` until a real DATABASE_URL is
// configured, at which point every call is served from PostgreSQL. The Prisma
// module is imported lazily so file-only deployments never load it.
// ---------------------------------------------------------------------------

function databaseEnabled(): boolean {
  const url = process.env.DATABASE_URL || process.env.DIRECT_URL || "";
  return /^postgres(ql)?:\/\//.test(url) && !url.includes("placeholder");
}

const dbStore = () => import("./store-db");

export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  if (databaseEnabled()) return (await dbStore()).findUserByEmail(normalizeEmail(email));
  return fileFindUserByEmail(email);
}

export async function findUserById(id: string): Promise<StoredUser | null> {
  if (databaseEnabled()) return (await dbStore()).findUserById(id);
  return fileFindUserById(id);
}

export async function createUser(input: {
  email: string;
  displayName: string;
  passwordHash: string;
  preferredLanguage?: string;
}): Promise<StoredUser> {
  input = { ...input, email: normalizeEmail(input.email), displayName: input.displayName.trim() };
  if (databaseEnabled()) return (await dbStore()).createUser(input);
  return fileCreateUser(input);
}

export async function recordLogin(id: string): Promise<void> {
  if (databaseEnabled()) return (await dbStore()).recordLogin(id);
  return fileRecordLogin(id);
}

export async function listUsers(): Promise<StoredUser[]> {
  if (databaseEnabled()) return (await dbStore()).listUsers();
  return fileListUsers();
}

export async function setUserFrozen(userId: string, reason: string): Promise<StoredUser | null> {
  if (databaseEnabled()) return (await dbStore()).setUserFrozen(userId, reason);
  return fileSetUserFrozen(userId, reason);
}

export async function setUserActive(userId: string): Promise<StoredUser | null> {
  if (databaseEnabled()) return (await dbStore()).setUserActive(userId);
  return fileSetUserActive(userId);
}

export async function updateUserProfile(
  userId: string,
  patch: UserProfilePatch
): Promise<StoredUser | null> {
  patch = { ...patch };
  if (patch.email !== undefined) patch.email = normalizeEmail(patch.email);
  if (patch.displayName !== undefined) patch.displayName = patch.displayName.trim();
  if (databaseEnabled()) return (await dbStore()).updateUserProfile(userId, patch);
  return fileUpdateUserProfile(userId, patch);
}

/** Replace the password hash. Returns false when the account no longer exists. */
export async function setUserPassword(userId: string, passwordHash: string): Promise<boolean> {
  if (databaseEnabled()) return (await dbStore()).setUserPassword(userId, passwordHash);
  return fileSetUserPassword(userId, passwordHash);
}

/** Mark the address as proven, or clear it when the address changes. */
export async function setEmailVerified(
  userId: string,
  verifiedAt: string | null
): Promise<boolean> {
  if (databaseEnabled()) return (await dbStore()).setEmailVerified(userId, verifiedAt);
  if (verifiedAt === null) return false;
  return fileSetEmailVerified(userId, verifiedAt);
}
