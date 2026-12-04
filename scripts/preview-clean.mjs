/**
 * Removes the preview client created by scripts/preview-seed.mjs.
 *
 *   node --env-file=.env scripts/preview-clean.mjs
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const rows = await prisma.appAccount.findMany({
  where: { email: "preview@example.com" },
  select: { id: true }
});

for (const row of rows) {
  await prisma.appNotification.deleteMany({ where: { ownerId: row.id } });
  await prisma.appTransaction.deleteMany({ where: { ownerId: row.id } });
  await prisma.appPosition.deleteMany({ where: { ownerId: row.id } });
  await prisma.appBeneficiary.deleteMany({ where: { ownerId: row.id } });
  await prisma.appTransferRequest.deleteMany({ where: { ownerId: row.id } });
  await prisma.appBankAccount.deleteMany({ where: { ownerId: row.id } });
  await prisma.appSession.deleteMany({ where: { subjectId: row.id } });
  await prisma.appAccount.delete({ where: { id: row.id } });
}

console.log(`removed ${rows.length} preview account(s)`);
await prisma.$disconnect();