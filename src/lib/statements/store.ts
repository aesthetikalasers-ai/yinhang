import { prisma } from "@/lib/db";
import { decimalToMinor, minorToAmount } from "@/lib/money";

/**
 * Statement data, derived from postings.
 *
 * Opening and closing balances are sums of the client's postings before and
 * inside the period, so a statement never has to guess a historical balance.
 */

export type StatementLine = {
  date: string;
  description: string;
  account: string;
  amount: number;
  balance: number;
  currency: string;
};

export type StatementSection = {
  currency: string;
  opening: number;
  closing: number;
  lines: StatementLine[];
};

export type StatementData = {
  clientName: string;
  clientNumber: string;
  periodStart: string;
  periodEnd: string;
  sections: StatementSection[];
  entryCount: number;
  generatedAt: string;
};

export type StatementRow = {
  id: string;
  periodStart: string;
  periodEnd: string;
  entryCount: number;
  generatedAt: string;
};

export async function buildStatementData(
  clientId: string,
  start: Date,
  end: Date
): Promise<StatementData> {
  const account = await prisma.appAccount.findUnique({
    where: { id: clientId },
    select: { displayName: true, clientNumber: true }
  });
  if (!account) throw new Error("CLIENT_NOT_FOUND");

  const [openingRows, postings] = await Promise.all([
    prisma.$queryRawUnsafe<Array<{ currency: string; total: string }>>(
      `SELECT p."currency",
              COALESCE(SUM(CASE WHEN p."direction" = 'DEBIT' THEN p."amount" ELSE -p."amount" END), 0)::text AS "total"
         FROM "app_postings" p
         JOIN "app_bank_accounts" a ON a."id" = p."accountId"
         JOIN "app_ledger_entries" e ON e."id" = p."entryId"
        WHERE a."ownerId" = $1::uuid AND e."occurredAt" < $2
        GROUP BY p."currency"`,
      clientId,
      start
    ),
    prisma.appPosting.findMany({
      where: {
        account: { ownerId: clientId },
        entry: { occurredAt: { gte: start, lt: end } }
      },
      include: {
        entry: { select: { description: true, occurredAt: true } },
        account: { select: { maskedNumber: true, currency: true } }
      },
      orderBy: { createdAt: "asc" }
    })
  ]);

  // Everything below is integer cents; only the returned rows become amounts.
  const opening = new Map<string, number>();
  for (const row of openingRows) opening.set(row.currency, decimalToMinor(row.total));

  const sections = new Map<string, StatementSection>();
  for (const [currency, value] of opening) {
    sections.set(currency, { currency, opening: value, closing: value, lines: [] });
  }

  let entryCount = 0;
  for (const posting of postings) {
    const currency = posting.account?.currency ?? posting.currency;
    const section =
      sections.get(currency) ??
      (() => {
        const created = { currency, opening: 0, closing: 0, lines: [] as StatementLine[] };
        sections.set(currency, created);
        return created;
      })();

    const magnitude = decimalToMinor(posting.amount);
    const signed = posting.direction === "DEBIT" ? magnitude : -magnitude;
    section.closing += signed;
    entryCount += 1;

    section.lines.push({
      date: posting.entry.occurredAt.toISOString().slice(0, 10),
      description: posting.entry.description,
      account: posting.account?.maskedNumber ?? "",
      amount: signed,
      balance: section.closing,
      currency
    });
  }

  return {
    clientName: account.displayName,
    clientNumber: account.clientNumber,
    periodStart: start.toISOString().slice(0, 10),
    periodEnd: new Date(end.getTime() - 1).toISOString().slice(0, 10),
    sections: [...sections.values()]
      .sort((a, b) => a.currency.localeCompare(b.currency))
      .map((section) => ({
        ...section,
        opening: minorToAmount(section.opening),
        closing: minorToAmount(section.closing),
        lines: section.lines.map((line) => ({
          ...line,
          amount: minorToAmount(line.amount),
          balance: minorToAmount(line.balance)
        }))
      })),
    entryCount,
    generatedAt: new Date().toISOString()
  };
}

export async function listStatements(clientId: string): Promise<StatementRow[]> {
  const rows = await prisma.appStatement.findMany({
    where: { clientId },
    orderBy: { periodStart: "desc" }
  });
  return rows.map((row) => ({
    id: row.id,
    periodStart: row.periodStart.toISOString().slice(0, 10),
    periodEnd: row.periodEnd.toISOString().slice(0, 10),
    entryCount: row.entryCount,
    generatedAt: row.generatedAt.toISOString()
  }));
}

export async function findStatement(clientId: string, id: string) {
  return prisma.appStatement.findFirst({ where: { id, clientId } });
}

export async function saveStatementRecord(input: {
  clientId: string;
  periodStart: Date;
  periodEnd: Date;
  storagePath: string;
  entryCount: number;
}): Promise<StatementRow> {
  const existing = await prisma.appStatement.findFirst({
    where: {
      clientId: input.clientId,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd
    }
  });

  const row = existing
    ? await prisma.appStatement.update({
        where: { id: existing.id },
        data: { storagePath: input.storagePath, entryCount: input.entryCount, generatedAt: new Date() }
      })
    : await prisma.appStatement.create({
        data: {
          clientId: input.clientId,
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
          storagePath: input.storagePath,
          entryCount: input.entryCount
        }
      });

  return {
    id: row.id,
    periodStart: row.periodStart.toISOString().slice(0, 10),
    periodEnd: row.periodEnd.toISOString().slice(0, 10),
    entryCount: row.entryCount,
    generatedAt: row.generatedAt.toISOString()
  };
}