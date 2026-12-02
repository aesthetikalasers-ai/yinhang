/** PostgreSQL implementation of the operator store. */

import { prisma } from "@/lib/db";
import type { Operator } from "./store";

type Row = {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  createdAt: Date;
};

const toOperator = (row: Row): Operator => ({
  id: row.id,
  email: row.email,
  displayName: row.displayName,
  passwordHash: row.passwordHash,
  createdAt: row.createdAt.toISOString()
});

export async function findOperatorByEmail(email: string): Promise<Operator | null> {
  const row = await prisma.appOperator.findUnique({ where: { email } });
  return row ? toOperator(row) : null;
}

export async function findOperatorById(id: string): Promise<Operator | null> {
  const row = await prisma.appOperator.findUnique({ where: { id } });
  return row ? toOperator(row) : null;
}

export async function listOperators(): Promise<Operator[]> {
  const rows = await prisma.appOperator.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map(toOperator);
}

export async function createOperator(input: {
  email: string;
  displayName: string;
  passwordHash: string;
}): Promise<Operator> {
  const existing = await prisma.appOperator.findUnique({ where: { email: input.email } });
  if (existing) throw new Error("EMAIL_TAKEN");

  const row = await prisma.appOperator.create({
    data: {
      email: input.email,
      displayName: input.displayName,
      passwordHash: input.passwordHash
    }
  });
  return toOperator(row);
}
