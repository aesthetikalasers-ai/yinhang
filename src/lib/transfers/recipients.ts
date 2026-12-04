/**
 * Clients a transfer can be addressed to.
 *
 * The transfer form offers a list instead of a free-text box: a client number
 * typed from memory is the easiest way to send money to the wrong person, and
 * the numbers have no check digit to catch a typo.
 */

import { prisma, isDatabaseConfigured } from "@/lib/db";
import { listUsers } from "@/lib/auth/store";

export type TransferRecipient = {
  clientNumber: string;
  displayName: string;
};

const MAX_RECIPIENTS = 300;

export async function listTransferRecipients(excludeClientId: string): Promise<TransferRecipient[]> {
  if (!isDatabaseConfigured()) {
    const users = await listUsers();
    return users
      .filter((user) => user.id !== excludeClientId && user.status !== "frozen")
      .slice(0, MAX_RECIPIENTS)
      .map((user) => ({ clientNumber: user.clientNumber, displayName: user.displayName }));
  }

  const rows = await prisma.appAccount.findMany({
    where: { id: { not: excludeClientId }, status: "ACTIVE" },
    select: { clientNumber: true, displayName: true },
    orderBy: { displayName: "asc" },
    take: MAX_RECIPIENTS
  });
  return rows;
}