/**
 * Saved beneficiaries.
 *
 * Database-backed: the cooling period and duplicate check must be durable.
 * Without a database the list is empty and writes report that explicitly.
 */

import { isDatabaseConfigured, prisma } from "@/lib/db";
import { COOLING_PERIOD_MS, beneficiaryState, normalizeClientNumber, type BeneficiaryState } from "./policy";

export type Beneficiary = {
  id: string;
  name: string;
  clientNumber: string;
  bankName: string | null;
  reference: string | null;
  status: "ACTIVE" | "BLOCKED";
  coolingUntil: string;
  createdAt: string;
  lastUsedAt: string | null;
  state: BeneficiaryState;
};

function requireDatabase(): void {
  if (!isDatabaseConfigured()) throw new Error("BENEFICIARY_REQUIRES_DATABASE");
}

function toBeneficiary(row: {
  id: string;
  name: string;
  clientNumber: string;
  bankName: string | null;
  reference: string | null;
  status: string;
  coolingUntil: Date;
  createdAt: Date;
  lastUsedAt: Date | null;
}): Beneficiary {
  const base = {
    id: row.id,
    name: row.name,
    clientNumber: row.clientNumber,
    bankName: row.bankName,
    reference: row.reference,
    status: row.status as "ACTIVE" | "BLOCKED",
    coolingUntil: row.coolingUntil.toISOString(),
    createdAt: row.createdAt.toISOString(),
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null
  };
  return { ...base, state: beneficiaryState(base) };
}

export async function listBeneficiaries(clientId: string): Promise<Beneficiary[]> {
  if (!isDatabaseConfigured()) return [];
  const rows = await prisma.appBeneficiary.findMany({
    where: { clientId },
    orderBy: { createdAt: "desc" }
  });
  return rows.map(toBeneficiary);
}

export async function addBeneficiary(input: {
  clientId: string;
  name: string;
  clientNumber: string;
  bankName?: string | null;
  reference?: string | null;
}): Promise<Beneficiary> {
  requireDatabase();

  const clientNumber = normalizeClientNumber(input.clientNumber);
  const target = await prisma.appAccount.findUnique({
    where: { clientNumber },
    select: { id: true }
  });
  if (!target) throw new Error("RECIPIENT_NOT_FOUND");
  if (target.id === input.clientId) throw new Error("SAME_ACCOUNT");

  const existing = await prisma.appBeneficiary.findUnique({
    where: { clientId_clientNumber: { clientId: input.clientId, clientNumber } }
  });
  if (existing) throw new Error("BENEFICIARY_DUPLICATE");

  const row = await prisma.appBeneficiary.create({
    data: {
      clientId: input.clientId,
      name: input.name.trim().slice(0, 160),
      clientNumber,
      bankName: input.bankName?.trim().slice(0, 160) || null,
      reference: input.reference?.trim().slice(0, 200) || null,
      coolingUntil: new Date(Date.now() + COOLING_PERIOD_MS)
    }
  });

  return toBeneficiary(row);
}

export async function getBeneficiary(clientId: string, id: string): Promise<Beneficiary | null> {
  if (!isDatabaseConfigured()) return null;
  const row = await prisma.appBeneficiary.findFirst({ where: { id, clientId } });
  return row ? toBeneficiary(row) : null;
}

export async function removeBeneficiary(clientId: string, id: string): Promise<boolean> {
  requireDatabase();
  const result = await prisma.appBeneficiary.deleteMany({ where: { id, clientId } });
  return result.count === 1;
}

export async function touchBeneficiary(id: string): Promise<void> {
  if (!isDatabaseConfigured()) return;
  await prisma.appBeneficiary.updateMany({
    where: { id },
    data: { lastUsedAt: new Date() }
  });
}
