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
import type { StoredUser, UserStatus } from "./store";

type Row = {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  clientNumber: string;
  createdAt: Date;
  lastLoginAt: Date | null;
  status: string;
  frozenReason: string | null;
  frozenAt: Date | null;
};

function toStored(row: Row): StoredUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    passwordHash: row.passwordHash,
    clientNumber: row.clientNumber,
    createdAt: row.createdAt.toISOString(),
    lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
    status: (row.status === "SUSPENDED" ? "frozen" : "active") as UserStatus,
    frozenReason: row.frozenReason,
    frozenAt: row.frozenAt ? row.frozenAt.toISOString() : null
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

export async function createUser(input: {
  email: string;
  displayName: string;
  passwordHash: string;
}): Promise<StoredUser> {
  const existing = await prisma.appAccount.findUnique({ where: { email: input.email } });
  if (existing) throw new Error("EMAIL_TAKEN");

  const row = await prisma.appAccount.create({
    data: {
      email: input.email,
      displayName: input.displayName,
      passwordHash: input.passwordHash,
      clientNumber: await generateClientNumber(),
      status: "ACTIVE"
    }
  });
  return toStored(row);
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
