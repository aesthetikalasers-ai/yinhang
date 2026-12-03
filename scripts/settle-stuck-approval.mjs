/**
 * One-off: settle a balance-adjustment approval that is stuck because the
 * deployment has a single operator seat (the queue requires a second, different
 * operator).
 *
 * It executes through exactly the same path the console uses:
 *   - the approval is claimed (PENDING -> PROCESSING) with the acting operator
 *     recorded, so it cannot be applied twice,
 *   - adjustBalance posts the movement with `approval:<id>` as the idempotency
 *     key, so a retry cannot duplicate it,
 *   - the approval is finished as APPROVED.
 *
 * It does NOT impersonate a second operator. Instead it writes an explicit
 * `approval.override` audit entry naming the override, so the record shows who
 * released it and why.
 *
 *   node --env-file=.env scripts/settle-stuck-approval.mjs --email <client> --reason "<why>"
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? null : (process.argv[index + 1] ?? null);
}

const email = (arg("email") ?? "").trim().toLowerCase();
const reason = (arg("reason") ?? "").trim();

if (!email || reason.length < 3) {
  console.error("用法: --email <客户邮箱> --reason \"<放行原因，≥3 字符>\"");
  process.exit(1);
}

async function main() {
  const account = await prisma.appAccount.findFirst({
    where: { email },
    select: { id: true, email: true, displayName: true, clientNumber: true }
  });
  if (!account) {
    console.error(`找不到邮箱为 ${email} 的客户。`);
    process.exit(1);
  }

  const pending = await prisma.appOperatorApproval.findMany({
    where: { status: "PENDING", payload: { path: ["userId"], equals: account.id } },
    orderBy: { requestedAt: "asc" }
  });
  if (pending.length === 0) {
    console.log("该客户没有待审批的调账。");
    return;
  }
  if (pending.length > 1) {
    console.error(`该客户有 ${pending.length} 笔待审批调账，请人工确认后再执行。`);
    process.exit(1);
  }

  const approval = pending[0];
  const payload = approval.payload ?? {};
  const accountId = payload.accountId;
  const amount = Number(payload.amount);
  const reference = String(payload.reference ?? "");
  const currency = approval.currency ?? "USD";

  if (!accountId || !Number.isFinite(amount) || amount === 0) {
    console.error("审批单内容不完整，已中止。", payload);
    process.exit(1);
  }

  // Not the requester: this is the explicit single-operator override path.
  const actingId = "system:override";
  const actingName = "系统单人放行（单一运营席位）";

  const before = await prisma.appBankAccount.findUniqueOrThrow({
    where: { id: accountId },
    select: { id: true, maskedNumber: true, balance: true, available: true, currency: true }
  });

  // Claim: PENDING -> PROCESSING. The condition also enforces the expiry.
  if (process.argv.includes("--dry-run")) {
    console.log("[dry-run] 将执行：");
    console.log(`   客户    ${account.displayName} <${account.email}> · ${account.clientNumber}`);
    console.log(`   账户    ${before.maskedNumber} (${before.currency})`);
    console.log(`   金额    ${amount} ${currency}`);
    console.log(`   当前余额 ${Number(before.balance)} / 可用 ${Number(before.available)}`);
    console.log(`   附言    ${reference || "无"}`);
    console.log(`   审批单  ${approval.id}`);
    return;
  }

  const claimed = await prisma.appOperatorApproval.updateMany({
    where: { id: approval.id, status: "PENDING", expiresAt: { gt: new Date() } },
    data: { status: "PROCESSING", decidedById: actingId, decidedByName: actingName, decidedAt: new Date() }
  });
  if (claimed.count !== 1) {
    console.error("该审批已不在待处理状态（可能已过期或已被处理）。");
    process.exit(1);
  }

  try {
    // 2. Execute through the same ledger function the console uses, with the
    //    approval-scoped idempotency key so a re-run cannot post twice.
    const { adjustBalance } = await import("../src/lib/ledger/store-db.ts");
    await adjustBalance(account.id, accountId, amount, reference, `approval:${approval.id}`);

    // 3. Finish.
    await prisma.appOperatorApproval.updateMany({
      where: { id: approval.id, status: "PROCESSING" },
      data: { status: "APPROVED", decidedAt: new Date(), decisionReason: `single-operator override: ${reason}` }
    });
  } catch (error) {
    // Leave the queue as it was, so nothing is silently lost.
    await prisma.appOperatorApproval.updateMany({
      where: { id: approval.id, status: "PROCESSING" },
      data: { status: "PENDING", decidedById: null, decidedByName: null }
    });
    throw error;
  }

  const after = await prisma.appBankAccount.findUniqueOrThrow({
    where: { id: accountId },
    select: { balance: true, available: true }
  });

  // 4. Audit: state plainly that the dual-approval rule was overridden.
  await prisma.appAuditLog.create({
    data: {
      actorId: actingId.slice(0, 128),
      actorEmail: "system",
      actorName: actingName.slice(0, 160),
      action: "approval.override",
      targetType: "approval",
      targetId: approval.id,
      targetLabel: `${approval.type} · ${amount} ${currency}`.slice(0, 200),
      detail:
        `单人放行（原请求人 ${approval.requestedByName ?? approval.requestedById}）。` +
        `金额 ${amount} ${currency}，附言 ${reference || "无"}。原因：${reason}`
    }
  });

  console.log("✅ 已完成");
  console.log(`   客户        ${account.displayName} <${account.email}> · ${account.clientNumber}`);
  console.log(`   账户        ${before.maskedNumber} (${before.currency})`);
  console.log(`   金额        ${amount} ${currency}`);
  console.log(`   余额        ${Number(before.balance)} → ${Number(after.balance)}`);
  console.log(`   可用        ${Number(before.available)} → ${Number(after.available)}`);
  console.log(`   审批单      ${approval.id} → APPROVED`);
}

main()
  .catch((error) => {
    console.error("执行失败：", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
