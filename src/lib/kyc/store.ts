/**
 * KYC records.
 *
 * Database-backed by design: identity verification, document metadata and the
 * review timeline must be durable and auditable. When no database is configured
 * the feature reports that explicitly instead of pretending to work.
 */

import type { AppKycDocumentType, KycStatus } from "@prisma/client";
import { isDatabaseConfigured, prisma } from "@/lib/db";
import {
  canSubmit,
  decisionToStatus,
  hasExpiredDocument,
  isKycEditable,
  type KycDecision,
  type KycDocument,
  type KycDocumentType,
  type KycStatusValue
} from "./policy";

export type KycDocumentRow = {
  id: string;
  type: KycDocumentType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status: "UPLOADED" | "APPROVED" | "REJECTED";
  reviewNote: string | null;
  reviewedAt: string | null;
  uploadedAt: string;
  expiresAt: string | null;
  scanStatus: "PENDING" | "CLEAN" | "INFECTED" | "SKIPPED";
  scanNote: string | null;
};

export type KycEventRow = {
  id: string;
  fromStatus: KycStatusValue | null;
  toStatus: KycStatusValue;
  note: string | null;
  actorName: string;
  createdAt: string;
};

export type KycOverview = {
  status: KycStatusValue;
  documents: KycDocumentRow[];
  events: KycEventRow[];
};

function requireDatabase(): void {
  if (!isDatabaseConfigured()) throw new Error("KYC_REQUIRES_DATABASE");
}

/** Hosted poolers can be slow; the default 5s transaction budget is too tight. */
/**
 * Interactive transaction budget.
 *
 * KYC submission writes an account update, the document rows and the review
 * event in one commit. Against a remote pooler each statement is a network round
 * trip, so the 20 s default was not enough and Prisma closed the transaction
 * mid-flight (`P2028`). 60 s removes that failure mode; the work inside the
 * transaction is still bounded and does no external I/O.
 */
const TX_OPTIONS = { maxWait: 15_000, timeout: 60_000 } as const;
function toDocument(row: {
  id: string;
  type: AppKycDocumentType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  reviewNote: string | null;
  reviewedAt: Date | null;
  uploadedAt: Date;
  expiresAt: Date | null;
  scanStatus: string;
  scanNote: string | null;
}): KycDocumentRow {
  return {
    id: row.id,
    type: row.type as KycDocumentType,
    originalName: row.originalName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    status: row.status as KycDocumentRow["status"],
    reviewNote: row.reviewNote,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    uploadedAt: row.uploadedAt.toISOString(),
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    scanStatus: row.scanStatus as KycDocumentRow["scanStatus"],
    scanNote: row.scanNote
  };
}

export type KycIdentityInput = {
  dateOfBirth: string;
  nationality: string;
  countryOfResidence: string;
};

/**
 * Stores the details the client types in before any document is reviewed.
 * Refused once the file has left the client's hands, so what the bank reviewed
 * cannot be swapped afterwards.
 *
 * The account name is deliberately not writable here: it is the name on the
 * statements and the audit trail, and a client must not be able to rename
 * themselves while verifying. A legal name change goes through the operator.
 */
export async function updateKycIdentity(clientId: string, input: KycIdentityInput): Promise<void> {
  requireDatabase();

  const account = await prisma.appAccount.findUnique({
    where: { id: clientId },
    select: { kycStatus: true }
  });
  if (!account) throw new Error("CLIENT_NOT_FOUND");
  if (!isKycEditable(account.kycStatus as KycStatusValue)) throw new Error("KYC_LOCKED");

  await prisma.appAccount.update({
    where: { id: clientId },
    data: {
      dateOfBirth: input.dateOfBirth.slice(0, 20) || null,
      nationality: input.nationality.slice(0, 80) || null,
      countryOfResidence: input.countryOfResidence.slice(0, 80) || null
    }
  });
}

export async function getKycOverview(clientId: string): Promise<KycOverview> {
  requireDatabase();

  const [account, documents, events] = await Promise.all([
    prisma.appAccount.findUnique({ where: { id: clientId }, select: { kycStatus: true } }),
    prisma.appKycDocument.findMany({ where: { clientId }, orderBy: { uploadedAt: "desc" } }),
    prisma.appKycEvent.findMany({ where: { clientId }, orderBy: { createdAt: "desc" }, take: 50 })
  ]);

  if (!account) throw new Error("CLIENT_NOT_FOUND");

  return {
    status: account.kycStatus as KycStatusValue,
    documents: documents.map(toDocument),
    events: events.map((event) => ({
      id: event.id,
      fromStatus: event.fromStatus as KycStatusValue | null,
      toStatus: event.toStatus as KycStatusValue,
      note: event.note,
      actorName: event.actorName,
      createdAt: event.createdAt.toISOString()
    }))
  };
}

export async function addKycDocument(input: {
  clientId: string;
  type: KycDocumentType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  checksumSha256: string | null;
  actorName: string;
  scanStatus?: "PENDING" | "CLEAN" | "INFECTED" | "SKIPPED";
  scanNote?: string | null;
}): Promise<KycDocumentRow> {
  requireDatabase();

  return prisma.$transaction(async (tx) => {
    const account = await tx.appAccount.findUnique({
      where: { id: input.clientId },
      select: { kycStatus: true }
    });
    if (!account) throw new Error("CLIENT_NOT_FOUND");

    const created = await tx.appKycDocument.create({
      data: {
        clientId: input.clientId,
        type: input.type as AppKycDocumentType,
        originalName: input.originalName.slice(0, 255),
        mimeType: input.mimeType.slice(0, 120),
        sizeBytes: input.sizeBytes,
        storagePath: input.storagePath,
        checksumSha256: input.checksumSha256,
        status: "UPLOADED",
        scanStatus: input.scanStatus ?? "SKIPPED",
        scanNote: input.scanNote?.slice(0, 500) || null
      }
    });

    if (account.kycStatus === "NOT_STARTED") {
      await tx.appAccount.update({
        where: { id: input.clientId },
        data: { kycStatus: "DRAFT" }
      });
      await tx.appKycEvent.create({
        data: {
          clientId: input.clientId,
          fromStatus: "NOT_STARTED",
          toStatus: "DRAFT",
          note: "first document uploaded",
          actorId: input.clientId,
          actorName: input.actorName.slice(0, 160)
        }
      });
    }

    return toDocument(created);
  }, TX_OPTIONS);
}

export async function submitKyc(
  clientId: string,
  actor: { id: string; name: string }
): Promise<{ fromStatus: KycStatusValue; toStatus: KycStatusValue }> {
  requireDatabase();

  return prisma.$transaction(async (tx) => {
    const account = await tx.appAccount.findUnique({
      where: { id: clientId },
      select: { kycStatus: true }
    });
    if (!account) throw new Error("CLIENT_NOT_FOUND");

    const documents = await tx.appKycDocument.findMany({
      where: { clientId },
      select: { type: true, status: true }
    });

    const verdict = canSubmit(
      account.kycStatus as KycStatusValue,
      documents.map((document) => ({
        type: document.type as KycDocument["type"],
        status: document.status as KycDocument["status"]
      }))
    );
    if (!verdict.ok) {
      const code: Record<string, string> = {
        NO_DOCUMENTS: "KYC_NO_DOCUMENTS",
        MISSING_IDENTITY: "KYC_MISSING_IDENTITY",
        MISSING_ADDRESS: "KYC_MISSING_ADDRESS",
        INVALID_STATUS: "KYC_INVALID_STATUS"
      };
      throw new Error(code[verdict.reason] ?? "KYC_INVALID_STATUS");
    }

    await tx.appAccount.update({
      where: { id: clientId },
      data: { kycStatus: "UNDER_REVIEW" }
    });
    await tx.appKycEvent.create({
      data: {
        clientId,
        fromStatus: account.kycStatus as KycStatus,
        toStatus: "UNDER_REVIEW",
        note: "submitted by client",
        actorId: actor.id.slice(0, 128),
        actorName: actor.name.slice(0, 160)
      }
    });

    return {
      fromStatus: account.kycStatus as KycStatusValue,
      toStatus: "UNDER_REVIEW"
    };
  }, TX_OPTIONS);
}

export async function reviewKyc(input: {
  clientId: string;
  decision: KycDecision;
  note: string;
  operator: { id: string; name: string; email: string };
  /** Optional fixed date (last moment of the day) applied to the reviewed files. */
  documentExpiresAt?: Date | null;
}): Promise<{ fromStatus: KycStatusValue; toStatus: KycStatusValue }> {
  requireDatabase();

  return prisma.$transaction(async (tx) => {
    const account = await tx.appAccount.findUnique({
      where: { id: input.clientId },
      select: { kycStatus: true }
    });
    if (!account) throw new Error("CLIENT_NOT_FOUND");

    // An expired identity document cannot support an approval, but the operator
    // can clear the block by supplying a new expiry date: the same form updates
    // the files a moment later, so checking the old date would dead-end them.
    if (input.decision === "APPROVE" && !input.documentExpiresAt) {
      const documents = await tx.appKycDocument.findMany({
        where: { clientId: input.clientId },
        select: { status: true, expiresAt: true }
      });
      if (hasExpiredDocument(documents)) throw new Error("KYC_DOCUMENT_EXPIRED");
    }

    const toStatus = decisionToStatus(input.decision) as KycStatus;
    const note = input.note.trim().slice(0, 1000) || null;

    await tx.appAccount.update({
      where: { id: input.clientId },
      data: { kycStatus: toStatus }
    });

    if (input.decision !== "REQUEST_INFO") {
      await tx.appKycDocument.updateMany({
        where: { clientId: input.clientId, status: "UPLOADED" },
        data: {
          status: input.decision === "APPROVE" ? "APPROVED" : "REJECTED",
          reviewNote: note,
          reviewedAt: new Date(),
          reviewedBy: input.operator.email.slice(0, 160),
          ...(input.documentExpiresAt ? { expiresAt: input.documentExpiresAt } : {})
        }
      });
    }

    await tx.appKycEvent.create({
      data: {
        clientId: input.clientId,
        fromStatus: account.kycStatus as KycStatus,
        toStatus,
        note,
        actorId: input.operator.id.slice(0, 128),
        actorName: input.operator.name.slice(0, 160)
      }
    });

    return {
      fromStatus: account.kycStatus as KycStatusValue,
      toStatus: toStatus as KycStatusValue
    };
  }, TX_OPTIONS);
}

/**
 * Who is waiting on a decision, newest submission first.
 *
 * The operator console had the review form only inside a single client's file, so
 * nothing surfaced the queue: a submission sat unseen until someone happened to
 * open that client. This returns the rows the queue page needs in one query.
 */
export type KycQueueEntry = {
  clientId: string;
  displayName: string;
  clientNumber: string;
  email: string;
  status: KycStatusValue;
  documentCount: number;
  submittedAt: string | null;
  /** A non-rejected file past its expiry blocks an approval. */
  expired: boolean;
};

export async function listKycQueue(): Promise<KycQueueEntry[]> {
  requireDatabase();

  const accounts = await prisma.appAccount.findMany({
    where: { kycStatus: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
    select: { id: true, displayName: true, clientNumber: true, email: true, kycStatus: true },
    orderBy: { createdAt: "asc" }
  });
  if (accounts.length === 0) return [];

  const clientIds = accounts.map((account) => account.id);
  const [documents, submissions] = await Promise.all([
    prisma.appKycDocument.findMany({
      where: { clientId: { in: clientIds }, status: { not: "REJECTED" } },
      select: { clientId: true, expiresAt: true }
    }),
    prisma.appKycEvent.findMany({
      where: { clientId: { in: clientIds }, toStatus: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
      orderBy: { createdAt: "desc" },
      select: { clientId: true, createdAt: true }
    })
  ]);

  // One pass over the documents builds both the count and the expiry flag, so the
  // queue stays two queries regardless of how many clients are waiting.
  const now = Date.now();
  const documentCount = new Map<string, number>();
  const expired = new Set<string>();
  for (const document of documents) {
    documentCount.set(document.clientId, (documentCount.get(document.clientId) ?? 0) + 1);
    if (document.expiresAt && document.expiresAt.getTime() < now) expired.add(document.clientId);
  }

  // Ordered newest first, so the first hit per client is the latest submission.
  const submittedAt = new Map<string, Date>();
  for (const event of submissions) {
    if (!submittedAt.has(event.clientId)) submittedAt.set(event.clientId, event.createdAt);
  }

  return accounts.map((account) => ({
    clientId: account.id,
    displayName: account.displayName,
    clientNumber: account.clientNumber,
    email: account.email,
    status: account.kycStatus as KycStatusValue,
    documentCount: documentCount.get(account.id) ?? 0,
    submittedAt: submittedAt.get(account.id)?.toISOString() ?? null,
    expired: expired.has(account.id)
  }));
}

export async function getKycDocument(documentId: string): Promise<{
  id: string;
  clientId: string;
  originalName: string;
  mimeType: string;
  storagePath: string;
} | null> {
  requireDatabase();
  return prisma.appKycDocument.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      clientId: true,
      originalName: true,
      mimeType: true,
      storagePath: true
    }
  });
}
