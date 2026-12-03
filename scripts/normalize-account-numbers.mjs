/**
 * Replaces legacy masked account numbers (`•••• 6707`) with full ones
 * (`MHZB-4821-6707`).
 *
 * The portal shows clients their own account in full, so rows written before
 * that change would otherwise still render as dots. The conversion is
 * deterministic (derived from the account id) and idempotent: a row that no
 * longer matches the masked pattern is left alone.
 *
 * Dependent display strings are rewritten first, so transactions and transfer
 * requests keep pointing at the same account.
 */

import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const MASKED = /^[•\s]*\d{4}$/;

function derive(accountId, last4, taken) {
  for (let salt = 0; salt < 500; salt += 1) {
    const hex = createHash("sha256").update(`${accountId}:${salt}`).digest("hex");
    const first = String(parseInt(hex.slice(0, 4), 16) % 10000).padStart(4, "0");
    const candidate = `MHZB-${first}-${last4}`;
    if (!taken.has(candidate)) return candidate;
  }
  throw new Error(`could not derive an account number for ${accountId}`);
}

async function main() {
  const accounts = await prisma.appBankAccount.findMany({
    select: { id: true, ownerId: true, maskedNumber: true }
  });

  const legacy = accounts.filter((account) => MASKED.test(account.maskedNumber));
  if (legacy.length === 0) {
    console.log("no masked account numbers to normalise");
    return;
  }

  const takenByOwner = new Map();
  for (const account of accounts) {
    if (!takenByOwner.has(account.ownerId)) takenByOwner.set(account.ownerId, new Set());
    takenByOwner.get(account.ownerId).add(account.maskedNumber);
  }

  const changes = legacy.map((account) => {
    const taken = takenByOwner.get(account.ownerId);
    const last4 = account.maskedNumber.replace(/\D/g, "").slice(-4);
    const next = derive(account.id, last4, taken);
    taken.add(next);
    return { ...account, next };
  });

  // Transactions point at the account by id, so they follow automatically.
  // Only the transfer-request snapshot columns hold a copy of the number.
  const changesByOwner = changes.map((change) => ({ ...change }));

  let fromRequests = 0;
  for (const change of changesByOwner) {
    const result = await prisma.appTransferRequest.updateMany({
      where: { clientId: change.ownerId, fromAccountMasked: change.maskedNumber },
      data: { fromAccountMasked: change.next }
    });
    fromRequests += result.count;
    console.log(`${change.maskedNumber} → ${change.next}`);
  }

  // A transfer request names the payee by client number, so the payee's own
  // mapping decides the replacement value.
  const owners = await prisma.appAccount.findMany({ select: { id: true, clientNumber: true } });
  const numberToOwner = new Map(owners.map((owner) => [owner.clientNumber, owner.id]));
  const byOwnerAndMask = new Map(changes.map((change) => [`${change.ownerId}:${change.maskedNumber}`, change.next]));

  const requests = await prisma.appTransferRequest.findMany({
    select: { id: true, toClientNumber: true, toAccountMasked: true }
  });
  let toRequests = 0;
  for (const request of requests) {
    const ownerId = numberToOwner.get(request.toClientNumber);
    const replacement = ownerId ? byOwnerAndMask.get(`${ownerId}:${request.toAccountMasked}`) : undefined;
    if (!replacement) continue;
    await prisma.appTransferRequest.update({
      where: { id: request.id },
      data: { toAccountMasked: replacement }
    });
    toRequests += 1;
  }

  for (const change of changes) {
    await prisma.appBankAccount.update({
      where: { id: change.id },
      data: { maskedNumber: change.next }
    });
  }

  console.log(`done: ${changes.length} accounts, ${fromRequests + toRequests} transfer requests`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());