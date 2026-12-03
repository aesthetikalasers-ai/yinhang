import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/security/secret-box";
import { generateRecoveryCodes, hashRecoveryCode } from "./recovery";

/**
 * TOTP enrolment and verification state.
 *
 * Database-only: without PostgreSQL the portal hides enrolment instead of
 * pretending the factor exists. The operator console may reset an enrolment,
 * but the secret itself is never exposed outside the account holder's session.
 */

export type MfaSubject = "client" | "operator";

export type ActiveMfa = {
  id: string;
  userId: string;
  subjectType: MfaSubject;
  secret: string;
  lastUsedStep: number | null;
  createdAt: Date;
};

export type PendingMfa = {
  id: string;
  userId: string;
  subjectType: MfaSubject;
  secret: string;
  createdAt: Date;
};

export async function hasActiveMfa(
  userId: string,
  subjectType: MfaSubject = "client"
): Promise<boolean> {
  const count = await prisma.appMfaMethod.count({
    where: { userId, subjectType, disabledAt: null, verifiedAt: { not: null } }
  });
  return count > 0;
}

export async function getActiveMfa(
  userId: string,
  subjectType: MfaSubject = "client"
): Promise<ActiveMfa | null> {
  const row = await prisma.appMfaMethod.findFirst({
    where: { userId, subjectType, disabledAt: null, verifiedAt: { not: null } },
    orderBy: { createdAt: "desc" }
  });
  if (!row) return null;

  try {
    return {
      id: row.id,
      userId: row.userId,
      subjectType: row.subjectType as MfaSubject,
      secret: decryptSecret(row.secretCiphertext),
      lastUsedStep: row.lastUsedStep,
      createdAt: row.createdAt
    };
  } catch (error) {
    // A rotated AUTH_SECRET makes existing seeds unreadable. Treat the factor as
    // unavailable and leave the account to an operator reset instead of locking
    // the client out with a 500 on every sign-in.
    console.error(
      "[mfa] stored secret could not be decrypted:",
      error instanceof Error ? error.message : error
    );
    return null;
  }
}

export async function createPendingMfa(
  userId: string,
  secretCiphertext: string,
  label: string | null,
  subjectType: MfaSubject = "client"
): Promise<string> {
  // Only one unverified enrolment at a time, per subject.
  await prisma.appMfaMethod.updateMany({
    where: { userId, subjectType, verifiedAt: null, disabledAt: null },
    data: { disabledAt: new Date() }
  });
  const row = await prisma.appMfaMethod.create({
    data: { userId, subjectType, secretCiphertext, label: label?.slice(0, 80) ?? null }
  });
  return row.id;
}

export async function getPendingMfa(
  userId: string,
  id: string,
  subjectType: MfaSubject = "client"
): Promise<PendingMfa | null> {
  const row = await prisma.appMfaMethod.findFirst({
    where: { id, userId, subjectType, verifiedAt: null, disabledAt: null }
  });
  if (!row) return null;

  try {
    return {
      id: row.id,
      userId: row.userId,
      subjectType: row.subjectType as MfaSubject,
      secret: decryptSecret(row.secretCiphertext),
      createdAt: row.createdAt
    };
  } catch {
    return null;
  }
}

/** Activate the method and replace the recovery codes atomically. */
export async function confirmMfa(
  userId: string,
  id: string,
  subjectType: MfaSubject = "client"
): Promise<string[]> {
  const codes = generateRecoveryCodes();
  const hashes = codes.map((code) => hashRecoveryCode(code));

  await prisma.$transaction([
    prisma.appMfaMethod.updateMany({
      where: { id, userId, subjectType, verifiedAt: null, disabledAt: null },
      data: { verifiedAt: new Date() }
    }),
    prisma.appMfaRecoveryCode.deleteMany({ where: { userId, subjectType } }),
    prisma.appMfaRecoveryCode.createMany({
      data: hashes.map((codeHash) => ({ userId, subjectType, codeHash }))
    })
  ]);

  return codes;
}

/**
 * Accept a time step once. Returns false when the step was already used, which
 * is what stops a shoulder-surfed code from being replayed.
 */
export async function claimTotpStep(id: string, step: number): Promise<boolean> {
  const result = await prisma.appMfaMethod.updateMany({
    where: {
      id,
      OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: step } }]
    },
    data: { lastUsedStep: step, lastUsedAt: new Date() }
  });
  return result.count === 1;
}

export async function consumeRecoveryCode(
  userId: string,
  code: string,
  subjectType: MfaSubject = "client"
): Promise<boolean> {
  const result = await prisma.appMfaRecoveryCode.updateMany({
    where: { userId, subjectType, codeHash: hashRecoveryCode(code), usedAt: null },
    data: { usedAt: new Date() }
  });
  return result.count === 1;
}

export async function countUnusedRecoveryCodes(
  userId: string,
  subjectType: MfaSubject = "client"
): Promise<number> {
  return prisma.appMfaRecoveryCode.count({ where: { userId, subjectType, usedAt: null } });
}

export async function disableMfa(
  userId: string,
  id: string,
  subjectType: MfaSubject = "client"
): Promise<void> {
  await prisma.$transaction([
    prisma.appMfaMethod.updateMany({
      where: { id, userId, subjectType, disabledAt: null },
      data: { disabledAt: new Date() }
    }),
    prisma.appMfaRecoveryCode.deleteMany({ where: { userId, subjectType } })
  ]);
}

/** Operator escape hatch: remove every factor; the next sign-in is password-only. */
export async function resetMfa(
  userId: string,
  subjectType: MfaSubject = "client"
): Promise<number> {
  const [methods] = await prisma.$transaction([
    prisma.appMfaMethod.updateMany({
      where: { userId, subjectType, disabledAt: null },
      data: { disabledAt: new Date() }
    }),
    prisma.appMfaRecoveryCode.deleteMany({ where: { userId, subjectType } })
  ]);
  return methods.count;
}
