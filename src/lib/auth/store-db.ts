/**
 * PostgreSQL implementation of the user store.
 *
 * Mirrors the interface of `./store.ts` exactly so callers are unaware of which
 * backend is active. Selected at runtime by `isDatabaseConfigured()`.
 *
 * Enum mapping: the schema's `UserStatus` has no FROZEN member, so a frozen
 * account is stored as SUSPENDED with `frozenReason` / `frozenAt` alongside it.
 */

import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";
import {
  ensureStarterNotices,
  localeForPreferredLanguage
} from "@/lib/notification/store";
import type { KycStatus, StoredUser, UserProfilePatch, UserStatus } from "./store";

type Row = {
  id: string;
  email: string;
  emailVerifiedAt: Date | null;
  displayName: string;
  passwordHash: string;
  clientNumber: string;
  createdAt: Date;
  lastLoginAt: Date | null;
  status: string;
  frozenReason: string | null;
  frozenAt: Date | null;
  mobile: string | null;
  dateOfBirth: string | null;
  nationality: string | null;
  countryOfResidence: string | null;
  supportAgent: string | null;
  riskProfile: string | null;
  preferredLanguage: string;
  kycStatus: string;
};

/**
 * The schema enum has the full KYC lifecycle; the console exposes four states.
 * The three we do not surface are all treated as "pending" when read back.
 */
const KYC_FROM_DB: Record<string, KycStatus> = {
  NOT_STARTED: "not_started",
  DRAFT: "pending",
  SUBMITTED: "pending",
  UNDER_REVIEW: "pending",
  ADDITIONAL_INFORMATION_REQUIRED: "pending",
  APPROVED: "verified",
  REJECTED: "rejected",
  EXPIRED: "rejected"
};

const KYC_TO_DB: Record<KycStatus, string> = {
  not_started: "NOT_STARTED",
  pending: "UNDER_REVIEW",
  verified: "APPROVED",
  rejected: "REJECTED"
};

function toStored(row: Row): StoredUser {
  return {
    id: row.id,
    email: row.email,
    emailVerifiedAt: row.emailVerifiedAt ? row.emailVerifiedAt.toISOString() : null,
    displayName: row.displayName,
    passwordHash: row.passwordHash,
    clientNumber: row.clientNumber,
    createdAt: row.createdAt.toISOString(),
    lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
    status: (row.status === "SUSPENDED" ? "frozen" : "active") as UserStatus,
    frozenReason: row.frozenReason,
    frozenAt: row.frozenAt ? row.frozenAt.toISOString() : null,
    mobile: row.mobile,
    dateOfBirth: row.dateOfBirth,
    nationality: row.nationality,
    countryOfResidence: row.countryOfResidence,
    supportAgent: row.supportAgent,
    riskProfile: row.riskProfile,
    preferredLanguage: row.preferredLanguage,
    kycStatus: KYC_FROM_DB[row.kycStatus] ?? "not_started"
  };
}

export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  const row = await prisma.appAccount.findUnique({ where: { email } });
  return row ? toStored(row) : null;
}

export async function findUserById(id: string): Promise<StoredUser | null> {
  const row = await prisma.appAccount.findUnique({ where: { id } });
  return row ? toStored(row) : null;
}

export async function listUsers(): Promise<StoredUser[]> {
  const rows = await prisma.appAccount.findMany({ orderBy: { createdAt: "desc" } });
  return rows.map(toStored);
}

async function generateClientNumber(): Promise<string> {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const suffix = randomBytes(2).readUInt16BE(0).toString().padStart(5, "0").slice(-4);
    const candidate = `PB-${year}-${suffix}`;
    const clash = await prisma.appAccount.findUnique({ where: { clientNumber: candidate } });
    if (!clash) return candidate;
  }
  return `PB-${year}-${Date.now().toString().slice(-4)}`;
}

function handleConflict(error: unknown): never {
  // Expression indexes may have no column metadata in Prisma P2002.
  if ((error as { code?: string })?.code === "P2002") throw new Error("IDENTITY_TAKEN");
  throw error;
}

export async function createUser(input: {
  email: string;
  displayName: string;
  passwordHash: string;
  preferredLanguage?: string;
}): Promise<StoredUser> {
  const existing = await prisma.appAccount.findUnique({ where: { email: input.email } });
  if (existing) throw new Error("EMAIL_TAKEN");
  const sameName = await prisma.appAccount.findFirst({
    where: { displayName: { equals: input.displayName, mode: "insensitive" } }
  });
  if (sameName) throw new Error("IDENTITY_TAKEN");

  const row = await prisma.appAccount.create({
    data: {
      email: input.email,
      displayName: input.displayName,
      passwordHash: input.passwordHash,
      clientNumber: await generateClientNumber(),
      preferredLanguage: input.preferredLanguage ?? "English",
      status: "ACTIVE",
      // An account exists only after the bank opened it: the address is
      // recorded as confirmed from the start.
      emailVerifiedAt: new Date()
    }
  }).catch(handleConflict);

  // Welcome + fraud warning, in the account's own language.
  await seedStarterNotices(row.id, row.preferredLanguage);

  return toStored(row);
}

/**
 * Two standing notices for a new account: a welcome and a fraud warning.
 *
 * Issued here rather than in the registration action so every way an account is
 * opened — self-registration, the operator console, a future import — ends with
 * the same two notices. Failure is logged only: an announcement is not worth
 * losing an account over.
 */
async function seedStarterNotices(accountId: string, preferredLanguage: string): Promise<void> {
  await ensureStarterNotices(accountId, localeForPreferredLanguage(preferredLanguage)).catch(
    (error: unknown) => {
      console.error(
        "[notifications] starter notices failed:",
        error instanceof Error ? error.message : error
      );
    }
  );
}

export async function recordLogin(id: string): Promise<void> {
  await prisma.appAccount.update({ where: { id }, data: { lastLoginAt: new Date() } });
}

export async function setUserFrozen(id: string, reason: string): Promise<StoredUser | null> {
  const exists = await prisma.appAccount.findUnique({ where: { id } });
  if (!exists) return null;

  const row = await prisma.appAccount.update({
    where: { id },
    data: { status: "SUSPENDED", frozenReason: reason, frozenAt: new Date() }
  });
  return toStored(row);
}

export async function setUserActive(id: string): Promise<StoredUser | null> {
  const exists = await prisma.appAccount.findUnique({ where: { id } });
  if (!exists) return null;

  const row = await prisma.appAccount.update({
    where: { id },
    data: { status: "ACTIVE", frozenReason: null, frozenAt: null }
  });
  return toStored(row);
}

export async function updateUserProfile(
  id: string,
  patch: UserProfilePatch
): Promise<StoredUser | null> {
  const exists = await prisma.appAccount.findUnique({ where: { id } });
  if (!exists) return null;

  if (patch.email && patch.email !== exists.email) {
    const clash = await prisma.appAccount.findUnique({ where: { email: patch.email } });
    if (clash) throw new Error("EMAIL_TAKEN");
  }

  const emailChanged = Boolean(patch.email && patch.email !== exists.email);

  const row = await prisma.appAccount.update({
    where: { id },
    data: {
      ...(patch.email !== undefined ? { email: patch.email } : {}),
      // A changed address must be proven again before it can receive resets.
      ...(emailChanged ? { emailVerifiedAt: new Date() } : {}),
      ...(patch.displayName !== undefined ? { displayName: patch.displayName } : {}),
      ...(patch.mobile !== undefined ? { mobile: patch.mobile } : {}),
      ...(patch.dateOfBirth !== undefined ? { dateOfBirth: patch.dateOfBirth } : {}),
      ...(patch.nationality !== undefined ? { nationality: patch.nationality } : {}),
      ...(patch.countryOfResidence !== undefined
        ? { countryOfResidence: patch.countryOfResidence }
        : {}),
      ...(patch.supportAgent !== undefined ? { supportAgent: patch.supportAgent } : {}),
      ...(patch.riskProfile !== undefined ? { riskProfile: patch.riskProfile } : {}),
      ...(patch.preferredLanguage !== undefined
        ? { preferredLanguage: patch.preferredLanguage }
        : {}),
      ...(patch.kycStatus !== undefined ? { kycStatus: KYC_TO_DB[patch.kycStatus] as never } : {})
    }
  }).catch(handleConflict);
  return toStored(row);
}

/** Mark the address as proven, or clear it when the address changes. */
export async function setEmailVerified(id: string, verifiedAt: string | null): Promise<boolean> {
  const result = await prisma.appAccount.updateMany({
    where: { id },
    data: { emailVerifiedAt: verifiedAt ? new Date(verifiedAt) : null }
  });
  return result.count === 1;
}

/** Replace the password hash. Returns false when the account no longer exists. */
export async function setUserPassword(id: string, passwordHash: string): Promise<boolean> {
  const result = await prisma.appAccount.updateMany({
    where: { id },
    data: { passwordHash }
  });
  return result.count === 1;
}
