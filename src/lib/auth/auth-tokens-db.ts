import { prisma } from "@/lib/db";
import { hashAuthToken } from "./auth-token-utils";

/** Database half of the one-time token store. Loaded only when a database is configured. */

export type AuthTokenPurpose = "PASSWORD_RESET" | "EMAIL_VERIFICATION";

export async function dbIssueToken(input: {
  userId: string;
  purpose: AuthTokenPurpose;
  rawToken: string;
  expiresAt: Date;
  requestIpHash: string | null;
}): Promise<void> {
  const tokenHash = hashAuthToken(input.rawToken);

  await prisma.$transaction([
    // A new request invalidates every outstanding token for the same purpose.
    prisma.appAuthToken.updateMany({
      where: { userId: input.userId, purpose: input.purpose, consumedAt: null },
      data: { consumedAt: new Date() }
    }),
    prisma.appAuthToken.create({
      data: {
        userId: input.userId,
        purpose: input.purpose,
        tokenHash,
        expiresAt: input.expiresAt,
        requestIpHash: input.requestIpHash
      }
    })
  ]);
}

/** Read a token without consuming it; used to validate the password first. */
export async function dbPeekToken(
  rawToken: string,
  purpose: AuthTokenPurpose
): Promise<{ userId: string } | null> {
  const tokenHash = hashAuthToken(rawToken);
  const row = await prisma.appAuthToken.findUnique({
    where: { tokenHash },
    select: { userId: true, purpose: true, consumedAt: true, expiresAt: true }
  });
  if (!row || row.purpose !== purpose || row.consumedAt || row.expiresAt.getTime() <= Date.now()) {
    return null;
  }
  return { userId: row.userId };
}

/** Single-use consumption: only one caller can win the conditional update. */
export async function dbConsumeToken(
  rawToken: string,
  purpose: AuthTokenPurpose
): Promise<{ userId: string } | null> {
  const tokenHash = hashAuthToken(rawToken);

  const claimed = await prisma.appAuthToken.updateMany({
    where: { tokenHash, purpose, consumedAt: null, expiresAt: { gt: new Date() } },
    data: { consumedAt: new Date() }
  });
  if (claimed.count !== 1) return null;

  const row = await prisma.appAuthToken.findUnique({
    where: { tokenHash },
    select: { userId: true }
  });
  return row ? { userId: row.userId } : null;
}
