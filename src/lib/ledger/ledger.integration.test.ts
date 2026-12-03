/**
 * Ledger integration test against a real PostgreSQL database.
 *
 * Skipped unless `TEST_DATABASE_URL` is set, so `npm test` stays hermetic.
 * Run it with `npm run test:db`, which points the test at the database in
 * `.env`. Every row created here is tagged and removed in `afterAll`.
 */

import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const tag = `t${randomUUID().slice(0, 8)}`;
const round2 = (value: number) => Math.round(value * 100) / 100;

// Hosted poolers add seconds per statement; the whole suite talks to one.
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

type LedgerStore = typeof import("./store-db");

let prisma: PrismaClient;
let store: LedgerStore;
let payerId = "";
let payeeId = "";
let payerAccountId = "";
let payeeAccountId = "";
let firstRequestId = "";
let secondRequestId = "";
let payerClientNumber = "";
let payeeClientNumber = "";

async function posted(accountId: string): Promise<number> {
  const rows = await prisma.$queryRawUnsafe<Array<{ total: string }>>(
    `SELECT COALESCE(SUM(CASE WHEN "direction" = 'DEBIT' THEN "amount" ELSE -"amount" END), 0)::text AS total
       FROM "app_postings" WHERE "accountId" = $1::uuid`,
    accountId
  );
  return Number(rows[0]?.total ?? 0);
}

async function balanceOf(accountId: string): Promise<{ balance: number; available: number }> {
  const row = await prisma.appBankAccount.findUniqueOrThrow({ where: { id: accountId } });
  return { balance: Number(row.balance), available: Number(row.available) };
}

async function createClient(label: string): Promise<{ id: string; clientNumber: string; accountId: string }> {
  const account = await prisma.appAccount.create({
    data: {
      email: `${tag}-${label}@example.test`,
      passwordHash: "x",
      displayName: `Probe ${label}`,
      clientNumber: `${tag.toUpperCase()}-${label.toUpperCase()}`,
      bankAccounts: {
        create: {
          maskedNumber: label === "payer" ? "MHZB-9301-1140" : "MHZB-9302-2270",
          name: "Current",
          type: "Current",
          currency: "USD",
          balance: 0,
          available: 0
        }
      }
    },
    include: { bankAccounts: true }
  });
  return { id: account.id, clientNumber: account.clientNumber, accountId: account.bankAccounts[0].id };
}

describe.skipIf(!url)("ledger against PostgreSQL", () => {
  beforeAll(async () => {
    // `@/lib/db` reads the environment when it is imported, so point it at the
    // test database before the store module is loaded.
    process.env.DATABASE_URL = url;
    process.env.DIRECT_URL = process.env.DIRECT_URL || url;

    prisma = new PrismaClient({ datasourceUrl: url });
    store = await import("./store-db");

    const payer = await createClient("payer");
    const payee = await createClient("payee");
    payerId = payer.id;
    payerAccountId = payer.accountId;
    payerClientNumber = payer.clientNumber;
    payeeId = payee.id;
    payeeAccountId = payee.accountId;
    payeeClientNumber = payee.clientNumber;

    await store.recordDeposit(payerId, payerAccountId, 1000, `${tag} funding`);
  }, 90_000);

  afterAll(async () => {
    if (!prisma) return;
    try {
      await prisma.appTransferRequest.deleteMany({
        where: { clientId: { in: [payerId, payeeId].filter(Boolean) } }
      });
      await prisma.appAuthToken.deleteMany({
        where: { userId: { in: [payerId, payeeId].filter(Boolean) } }
      });
      await prisma.appMfaRecoveryCode.deleteMany({
        where: {
          OR: [
            { userId: { in: [payerId, payeeId].filter(Boolean) } },
            { userId: { startsWith: "env-" } }
          ]
        }
      });
      await prisma.appMfaMethod.deleteMany({
        where: {
          OR: [
            { userId: { in: [payerId, payeeId].filter(Boolean) } },
            { userId: { startsWith: "env-" } }
          ]
        }
      });
      await prisma.appKycDocument.deleteMany({
        where: { clientId: { in: [payerId, payeeId].filter(Boolean) } }
      });
      await prisma.appKycEvent.deleteMany({
        where: { clientId: { in: [payerId, payeeId].filter(Boolean) } }
      });
      await prisma.appBeneficiary.deleteMany({
        where: { clientId: { in: [payerId, payeeId].filter(Boolean) } }
      });
      await prisma.appStatement.deleteMany({
        where: { clientId: { in: [payerId, payeeId].filter(Boolean) } }
      });
      await prisma.appOperatorApproval.deleteMany({
        where: { requestedById: { startsWith: "probe-" } }
      });
      await prisma.appLedgerEntry.deleteMany({
        where: {
          postings: {
            some: { accountId: { in: [payerAccountId, payeeAccountId].filter(Boolean) } }
          }
        }
      });
      await prisma.appAccount.deleteMany({ where: { id: { in: [payerId, payeeId].filter(Boolean) } } });
    } finally {
      await prisma.$disconnect();
    }
  }, 90_000);

  it("posts a deposit as a balanced entry and equals the balance", async () => {
    expect(await balanceOf(payerAccountId)).toEqual({ balance: 1000, available: 1000 });
    expect(await posted(payerAccountId)).toBe(1000);

    const entry = await prisma.appLedgerEntry.findFirst({
      where: { kind: "DEPOSIT", postings: { some: { accountId: payerAccountId } } },
      include: { postings: true }
    });
    expect(entry).not.toBeNull();
    const debit = entry!.postings.filter((p) => p.direction === "DEBIT").reduce((s, p) => s + Number(p.amount), 0);
    const credit = entry!.postings.filter((p) => p.direction === "CREDIT").reduce((s, p) => s + Number(p.amount), 0);
    expect(debit).toBe(credit);
  });

  it("runs the approval lifecycle: hold, settle, double approval, rejection", async () => {
    const held = await store.holdTransferWithRequest(payerId, {
      accountId: payerAccountId,
      toClientNumber: payeeClientNumber,
      amount: 250,
      reference: `${tag} transfer`,
      clientName: "Probe Payer",
      clientNumber: payerClientNumber
    });
    firstRequestId = held.request.id;

    // Hold reduces available only; no entry is written yet.
    expect(await balanceOf(payerAccountId)).toEqual({ balance: 1000, available: 750 });
    expect(await posted(payerAccountId)).toBe(1000);

    // The hosted pooler can drop a transaction mid-flight (P2028); retry the
    // same idempotent settlement, or treat a committed request as settled.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        const settledAttempt = await store.settleTransferRequest(firstRequestId, "probe@operator");
        expect(settledAttempt.request.status).toBe("APPROVED");
        break;
      } catch (error) {
        const code = (error as { code?: string }).code ?? (error as Error).message;
        if (code === "REQUEST_NOT_PENDING") {
          const row = await prisma.appTransferRequest.findUniqueOrThrow({
            where: { id: firstRequestId }
          });
          if (row.status === "APPROVED") break;
        }
        if (["P2028", "P2024", "P1017", "P1001"].includes(code) && attempt < 3) {
          await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
          continue;
        }
        throw error;
      }
    }
    expect(
      (await prisma.appTransferRequest.findUniqueOrThrow({ where: { id: firstRequestId } })).status
    ).toBe("APPROVED");

    expect(await balanceOf(payerAccountId)).toEqual({ balance: 750, available: 750 });
    expect(await balanceOf(payeeAccountId)).toEqual({ balance: 250, available: 250 });
    expect(await posted(payerAccountId)).toBe(750);
    expect(await posted(payeeAccountId)).toBe(250);

    const request = await prisma.appTransferRequest.findUniqueOrThrow({ where: { id: firstRequestId } });
    expect(request.status).toBe("APPROVED");
    expect(request.decidedBy).toBe("probe@operator");

    const settledLedger = await prisma.appTransaction.findUniqueOrThrow({ where: { id: held.transaction.id } });
    expect(settledLedger.status).toBe("POSTED");

    // A second approval must fail without moving anything.
    await expect(store.settleTransferRequest(firstRequestId, "probe2@operator")).rejects.toThrow(
      "REQUEST_NOT_PENDING"
    );
    expect(await balanceOf(payerAccountId)).toEqual({ balance: 750, available: 750 });
    expect(await posted(payerAccountId)).toBe(750);

    // Rejection releases the hold and never posts.
    const second = await store.holdTransferWithRequest(payerId, {
      accountId: payerAccountId,
      toClientNumber: payeeClientNumber,
      amount: 200,
      reference: `${tag} rejection`,
      clientName: "Probe Payer",
      clientNumber: payerClientNumber
    });
    secondRequestId = second.request.id;
    expect((await balanceOf(payerAccountId)).available).toBe(550);

    const rejected = await store.rejectTransferRequest(secondRequestId, "probe@operator", "not today");
    expect(rejected.request.status).toBe("REJECTED");
    expect(rejected.request.decisionReason).toBe("not today");

    expect(await balanceOf(payerAccountId)).toEqual({ balance: 750, available: 750 });
    expect(await posted(payerAccountId)).toBe(750);
    expect(await balanceOf(payeeAccountId)).toEqual({ balance: 250, available: 250 });

    const rejectedLedger = await prisma.appTransaction.findUniqueOrThrow({ where: { id: second.transaction.id } });
    expect(rejectedLedger.status).toBe("CANCELLED");
  }, 120_000);

  it("keeps every account balance equal to its postings", async () => {
    for (const accountId of [payerAccountId, payeeAccountId]) {
      const { balance } = await balanceOf(accountId);
      expect(balance).toBe(await posted(accountId));
    }
  });

  it("moves a KYC file through submit and review", async () => {
    const { addKycDocument, getKycOverview, reviewKyc, submitKyc } = await import("../kyc/store");

    const base = {
      clientId: payerId,
      mimeType: "application/pdf",
      sizeBytes: 1234,
      checksumSha256: null,
      actorName: "Probe Payer"
    };
    await addKycDocument({
      ...base,
      type: "PASSPORT",
      originalName: "passport.pdf",
      storagePath: `local:${tag}/passport.pdf`
    });
    await addKycDocument({
      ...base,
      type: "PROOF_OF_ADDRESS",
      originalName: "address.pdf",
      storagePath: `local:${tag}/address.pdf`
    });

    let overview = await getKycOverview(payerId);
    expect(overview.status).toBe("DRAFT");
    expect(overview.documents).toHaveLength(2);

    await submitKyc(payerId, { id: payerId, name: "Probe Payer" });
    overview = await getKycOverview(payerId);
    expect(overview.status).toBe("UNDER_REVIEW");

    await reviewKyc({
      clientId: payerId,
      decision: "APPROVE",
      note: "documents verified",
      operator: { id: "probe-operator", name: "Probe Operator", email: "probe@operator" }
    });
    overview = await getKycOverview(payerId);
    expect(overview.status).toBe("APPROVED");
    expect(overview.documents.every((document) => document.status === "APPROVED")).toBe(true);
    expect(overview.events.length).toBeGreaterThanOrEqual(3);
  });

  it("lets an operator approve a client who never submitted documents", async () => {
    const { getKycOverview, reviewKyc } = await import("../kyc/store");

    // Fresh client with no KYC files at all: the operator verifies offline and
    // records the decision directly, so no submission step is required.
    const walkIn = await createClient("walkin");

    const before = await getKycOverview(walkIn.id);
    expect(before.status).toBe("NOT_STARTED");
    expect(before.documents).toHaveLength(0);

    await reviewKyc({
      clientId: walkIn.id,
      decision: "APPROVE",
      note: "verified in branch",
      operator: { id: "probe-operator", name: "Probe Operator", email: "probe@operator" }
    });

    const after = await getKycOverview(walkIn.id);
    expect(after.status).toBe("APPROVED");
    expect(after.events.at(-1)?.toStatus).toBe("APPROVED");
  });

  it("saves a beneficiary and enforces the cooling period", async () => {
    const { addBeneficiary, listBeneficiaries, removeBeneficiary } = await import(
      "../beneficiaries/store"
    );

    const created = await addBeneficiary({
      clientId: payerId,
      name: "Probe Payee",
      clientNumber: payeeClientNumber
    });
    expect(created.state).toBe("COOLING");

    await expect(
      addBeneficiary({ clientId: payerId, name: "Duplicate", clientNumber: payeeClientNumber })
    ).rejects.toThrow("BENEFICIARY_DUPLICATE");

    const list = await listBeneficiaries(payerId);
    expect(list.some((beneficiary) => beneficiary.id === created.id)).toBe(true);

    expect(await removeBeneficiary(payerId, created.id)).toBe(true);
    expect(await listBeneficiaries(payerId)).toHaveLength(0);
  });

  it("derives a statement from postings", async () => {
    const { buildStatementData } = await import("../statements/store");
    const start = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const end = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const data = await buildStatementData(payerId, start, end);
    expect(data.entryCount).toBeGreaterThan(0);
    expect(data.sections.length).toBeGreaterThan(0);
    expect(data.clientNumber).toBe(payerClientNumber);
  });

  it("records the address as verified when the account is opened", async () => {
    const { createUser, findUserById, setEmailVerified } = await import("../auth/store");

    // Opening an account completes verification: the operator met the client in
    // person, or the self-registered record is treated as confirmed. The flag is
    // informational and never blocks sign-in.
    const created = await createUser({
      email: `verify-${tag}@example.test`,
      displayName: `Verify ${tag}`,
      passwordHash: "x"
    });
    expect(created.emailVerifiedAt).toBeTruthy();

    const stored = await findUserById(created.id);
    expect(stored?.emailVerifiedAt).toBeTruthy();

    // A legacy record can still be marked by hand.
    await prisma.appAccount.update({ where: { id: created.id }, data: { emailVerifiedAt: null } });
    expect(await setEmailVerified(created.id, new Date().toISOString())).toBe(true);

    await prisma.appAccount.deleteMany({ where: { id: created.id } });
  });

  it("posts a single-operator balance adjustment above the threshold without a queue", async () => {
    const { requiresDualApproval } = await import("../operator/approval-policy");
    const { adjustBalance } = await import("./store-db");
    const { findOpenApproval } = await import("../operator/approvals");

    // 上分/下分 is back-office bookkeeping: one operator posts it directly,
    // whatever the amount, and nothing is queued for a second approval.
    expect(requiresDualApproval(50_000, "USD", "BALANCE_ADJUSTMENT")).toBe(false);

    const before = await balanceOf(payerAccountId);
    const reference = `probe single ${tag}`;

    await adjustBalance(payerId, payerAccountId, 50_000, reference);

    const after = await balanceOf(payerAccountId);
    expect(after.balance - before.balance).toBe(50_000);
    expect(after.available - before.available).toBe(50_000);

    // The posting layer agrees with the balance it just moved.
    expect(await posted(payerAccountId)).toBe(after.balance);

    expect(await findOpenApproval("BALANCE_ADJUSTMENT", `probe:${tag}`)).toBeNull();

    // Put the account back so later assertions keep their expectations.
    await adjustBalance(payerId, payerAccountId, -50_000, `${reference} reverse`);
    expect(await balanceOf(payerAccountId)).toEqual(before);
  });

  it("accepts an adjustment with no reference and names it from the direction", async () => {
    const { adjustBalance } = await import("./store-db");

    const before = await balanceOf(payerAccountId);

    // An empty reference is allowed: the operator does not have to type one.
    const credit = await adjustBalance(payerId, payerAccountId, 25, "");
    expect(credit.description).toBe("Cash deposit");

    const debit = await adjustBalance(payerId, payerAccountId, -25, "   ");
    expect(debit.description).toBe("Cash withdrawal");

    // Net effect is zero, and the postings still agree with the balance.
    const after = await balanceOf(payerAccountId);
    expect(after).toEqual(before);
    expect(await posted(payerAccountId)).toBe(after.balance);
  });

  it("runs a dual approval exactly once", async () => {
    const {
      claimApproval,
      createApproval,
      finishApproval,
      getApproval
    } = await import("../operator/approvals");
    const { adjustBalance } = await import("./store-db");

    const before = await balanceOf(payerAccountId);
    const approval = await createApproval({
      type: "BALANCE_ADJUSTMENT",
      targetId: `probe:${tag}`,
      payload: { userId: payerId, accountId: payerAccountId, amount: 100, reference: "probe dual" },
      amount: 100,
      currency: "USD",
      requestedById: "probe-op-a",
      requestedByName: "Operator A"
    });

    expect(await claimApproval(approval.id, "probe-op-a", "Operator A")).toBe(false);
    expect(await claimApproval(approval.id, "probe-op-b", "Operator B")).toBe(true);

    const key = `approval:${approval.id}`;
    await adjustBalance(payerId, payerAccountId, 100, "probe dual", key);
    await expect(adjustBalance(payerId, payerAccountId, 100, "probe dual", key)).rejects.toThrow();

    await finishApproval(approval.id, "APPROVED", null);
    const after = await balanceOf(payerAccountId);
    expect(round2(after.balance - before.balance)).toBe(100);
    expect(round2(after.available - before.available)).toBe(100);

    const stored = await getApproval(approval.id);
    expect(stored?.status).toBe("APPROVED");
  });

  it("expires a stale approval and records it in history", async () => {
    const { createApproval, getApproval, listApprovalHistory } = await import("../operator/approvals");
    const { runApprovalMaintenance } = await import("../operator/approval-maintenance");

    const approval = await createApproval({
      type: "BALANCE_ADJUSTMENT",
      targetId: `expire:${tag}`,
      payload: {},
      amount: 50,
      currency: "USD",
      requestedById: "probe-op-a",
      requestedByName: "Operator A"
    });

    await prisma.appOperatorApproval.update({
      where: { id: approval.id },
      data: { expiresAt: new Date(Date.now() - 1000) }
    });

    await runApprovalMaintenance();

    const stored = await getApproval(approval.id);
    expect(stored?.status).toBe("EXPIRED");
    expect(stored?.decidedByName).toBe("system");

    const history = await listApprovalHistory();
    expect(history.some((row) => row.id === approval.id)).toBe(true);
  });

  it("generates a monthly statement from postings and expires old archives", async () => {
    // Keep the generated PDFs in .data/kyc: the hosted bucket is not reachable
    // from every CI network, and the storage choice is read per call.
    delete process.env.SUPABASE_SECRET_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const now = new Date();
    const prevStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const prevEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const label = `${prevStart.getUTCFullYear()}-${String(prevStart.getUTCMonth() + 1).padStart(2, "0")}`;

    // Move the probe's entries into the previous month so the month is closed.
    await prisma.appLedgerEntry.updateMany({
      where: {
        postings: { some: { accountId: { in: [payerAccountId, payeeAccountId] } } }
      },
      data: { occurredAt: new Date(prevStart.getTime() + 12 * 60 * 60 * 1000) }
    });

    const { runMonthlyStatements, cleanupStatements } = await import("../statements/jobs");
    const scope = { clientIds: [payerId, payeeId] };
    const run = await runMonthlyStatements(label, now, scope);
    expect(run.failed).toBe(0);
    expect(run.generated).toBeGreaterThanOrEqual(1);

    const statement = await prisma.appStatement.findFirstOrThrow({
      where: { clientId: payerId, periodStart: prevStart, periodEnd: prevEnd }
    });
    expect(statement.entryCount).toBeGreaterThan(0);

    // Re-running is idempotent.
    const again = await runMonthlyStatements(label, now, scope);
    expect(again.generated).toBe(0);
    expect(again.skipped).toBeGreaterThanOrEqual(1);

    // Retention deletes the row for an archive older than the window.
    const old = await prisma.appStatement.create({
      data: {
        clientId: payerId,
        periodStart: new Date("2020-01-01T00:00:00Z"),
        periodEnd: new Date("2020-02-01T00:00:00Z"),
        storagePath: `local:${payerId}/missing-${tag}.pdf`,
        entryCount: 0
      }
    });
    const cleanup = await cleanupStatements(24, now, scope);
    expect(cleanup.deleted).toBeGreaterThanOrEqual(1);
    expect(await prisma.appStatement.findUnique({ where: { id: old.id } })).toBeNull();

    const { deleteDocument } = await import("@/lib/documents/storage");
    const generated = await prisma.appStatement.findMany({
      where: { clientId: { in: [payerId, payeeId] } },
      select: { storagePath: true }
    });
    for (const row of generated) await deleteDocument(row.storagePath);
  });

  it("refuses a KYC approval when a document has expired", async () => {
    const { reviewKyc } = await import("../kyc/store");

    await prisma.appAccount.update({ where: { id: payerId }, data: { kycStatus: "UNDER_REVIEW" } });
    const document = await prisma.appKycDocument.create({
      data: {
        clientId: payerId,
        type: "PASSPORT",
        originalName: "probe.pdf",
        mimeType: "application/pdf",
        sizeBytes: 10,
        storagePath: `probe:${tag}:${randomUUID()}`,
        status: "UPLOADED",
        scanStatus: "SKIPPED",
        expiresAt: new Date("2020-01-01T00:00:00Z")
      }
    });

    const operator = { id: "probe-op", name: "Probe Operator", email: "probe@example.test" };
    await expect(
      reviewKyc({ clientId: payerId, decision: "APPROVE", note: "", operator })
    ).rejects.toThrow("KYC_DOCUMENT_EXPIRED");

    await prisma.appKycDocument.update({
      where: { id: document.id },
      data: { expiresAt: new Date(Date.UTC(2099, 0, 1)) }
    });
    const approved = await reviewKyc({
      clientId: payerId,
      decision: "APPROVE",
      note: "",
      operator
    });
    expect(approved.toStatus).toBe("APPROVED");
  });

  it("issues a single-use reset token and rotates the password hash", async () => {
    const { issueAuthToken, peekAuthToken, consumeAuthToken } = await import("../auth/auth-tokens");
    const { setUserPassword } = await import("../auth/store");
    const { hashPassword, verifyPassword } = await import("../auth/password");

    const raw = await issueAuthToken({ userId: payerId, purpose: "PASSWORD_RESET", ttlMs: 60_000 });
    expect(await peekAuthToken(raw, "PASSWORD_RESET")).toEqual({ userId: payerId });

    expect(await consumeAuthToken(raw, "PASSWORD_RESET")).toEqual({ userId: payerId });
    // Single use: the second attempt must fail.
    expect(await consumeAuthToken(raw, "PASSWORD_RESET")).toBeNull();

    const hash = await hashPassword("quiet-harbour-2026");
    expect(await setUserPassword(payerId, hash)).toBe(true);

    const stored = await prisma.appAccount.findUniqueOrThrow({ where: { id: payerId } });
    expect(await verifyPassword("quiet-harbour-2026", stored.passwordHash)).toBe(true);
    expect(await verifyPassword("wrong-password-2026", stored.passwordHash)).toBe(false);
  });

  it("enrols TOTP, refuses a replayed code, and accepts a recovery code once", async () => {
    const mfa = await import("../mfa/store");
    const { encryptSecret } = await import("../security/secret-box");
    const { generateTotpSecret } = await import("../auth/totp");

    const secret = generateTotpSecret();
    const methodId = await mfa.createPendingMfa(payerId, encryptSecret(secret), "integration");

    const pending = await mfa.getPendingMfa(payerId, methodId);
    expect(pending?.secret).toBe(secret);

    const codes = await mfa.confirmMfa(payerId, methodId);
    expect(codes).toHaveLength(10);
    expect(await mfa.hasActiveMfa(payerId)).toBe(true);

    const active = await mfa.getActiveMfa(payerId);
    expect(active?.secret).toBe(secret);

    // The current step is accepted once...
    const step = Math.floor(Date.now() / 1000 / 30);
    expect(await mfa.claimTotpStep(active!.id, step)).toBe(true);
    // ...and the same step is refused afterwards (replay guard).
    expect(await mfa.claimTotpStep(active!.id, step)).toBe(false);

    // A recovery code works exactly once.
    expect(await mfa.consumeRecoveryCode(payerId, codes[0])).toBe(true);
    expect(await mfa.consumeRecoveryCode(payerId, codes[0])).toBe(false);
    expect(await mfa.countUnusedRecoveryCodes(payerId)).toBe(9);

    // The operator reset removes the factor and the codes.
    expect(await mfa.resetMfa(payerId)).toBeGreaterThan(0);
    expect(await mfa.hasActiveMfa(payerId)).toBe(false);
    expect(await mfa.countUnusedRecoveryCodes(payerId)).toBe(0);
  });

  it("keeps operator and client factors separate for the same id text", async () => {
    const mfa = await import("../mfa/store");
    const { encryptSecret } = await import("../security/secret-box");
    const { generateTotpSecret } = await import("../auth/totp");

    // An environment-derived operator id is not a UUID; text columns accept it.
    const operatorId = `env-${tag}-operator`;

    const operatorSecret = generateTotpSecret();
    const operatorMethod = await mfa.createPendingMfa(
      operatorId,
      encryptSecret(operatorSecret),
      "operator",
      "operator"
    );
    await mfa.confirmMfa(operatorId, operatorMethod, "operator");

    expect(await mfa.hasActiveMfa(operatorId, "operator")).toBe(true);
    // Same id string, other subject type: no factor, so the populations cannot
    // be confused by a shared identifier.
    expect(await mfa.hasActiveMfa(operatorId, "client")).toBe(false);

    const operatorCodes = await mfa.countUnusedRecoveryCodes(operatorId, "operator");
    expect(operatorCodes).toBe(10);
    expect(await mfa.countUnusedRecoveryCodes(operatorId, "client")).toBe(0);

    // Resetting the client population leaves the operator factor intact.
    await mfa.resetMfa(operatorId, "client");
    expect(await mfa.hasActiveMfa(operatorId, "operator")).toBe(true);

    await mfa.resetMfa(operatorId, "operator");
    expect(await mfa.hasActiveMfa(operatorId, "operator")).toBe(false);
  });
});
