/**
 * Seeds one client that looks like an active relationship: two accounts, five
 * positions across the catalogue, posted activity and two notices.
 *
 *   node --env-file=.env scripts/preview-seed.mjs
 *
 * Prints the login and a session cookie. Run scripts/preview-clean.mjs to undo.
 */

import { PrismaClient } from "@prisma/client";
import { randomBytes, scrypt as scryptCallback, createHash, createHmac, randomUUID } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const prisma = new PrismaClient();

const EMAIL = "preview@example.com";
const PASSWORD = "Preview!2026";

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize("NFKC"), salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

const existing = await prisma.appAccount.findUnique({ where: { email: EMAIL } });
if (existing) {
  console.log("already seeded", existing.clientNumber);
  await prisma.$disconnect();
  process.exit(0);
}

const client = await prisma.appAccount.create({
  data: {
    email: EMAIL,
    passwordHash: await hashPassword(PASSWORD),
    displayName: "Darrell Lee Dudley",
    clientNumber: "PB-PREVIEW-01",
    kycStatus: "APPROVED",
    emailVerifiedAt: new Date(),
    bankAccounts: {
      create: [
        {
          maskedNumber: "MHZB-2330-7842",
          name: "Current",
          type: "Current",
          currency: "USD",
          balance: 128450.25,
          available: 128450.25
        },
        {
          maskedNumber: "MHZB-2331-1190",
          name: "Current",
          type: "Investment",
          currency: "EUR",
          balance: 41200.6,
          available: 41200.6
        }
      ]
    },
    positions: {
      create: [
        { symbol: "AAPL", quantity: 120, averageCost: 186.4 },
        { symbol: "MSFT", quantity: 48, averageCost: 398.15 },
        { symbol: "VOO", quantity: 150, averageCost: 468.9 },
        { symbol: "GLD", quantity: 210, averageCost: 219.35 },
        { symbol: "NESN", quantity: 300, averageCost: 92.8 }
      ]
    }
  }
});

const transfers = [
  { description: "开户入金", type: "TRANSFER_IN", amount: 250000, daysAgo: 64 },
  { description: "买入 AAPL 120 股", type: "BUY", amount: -22368, daysAgo: 58 },
  { description: "买入 VOO 150 股", type: "BUY", amount: -70335, daysAgo: 41 },
  { description: "现金股息 · VOO", type: "DIVIDEND", amount: 412.35, daysAgo: 22 },
  { description: "季度账户管理费", type: "FEE", amount: -120, daysAgo: 14 },
  { description: "买入 GLD 210 股", type: "BUY", amount: -46063.5, daysAgo: 6 }
];

for (const row of transfers) {
  const occurredAt = new Date(Date.now() - row.daysAgo * 86400000);
  await prisma.appTransaction.create({
    data: {
      ownerId: client.id,
      description: row.description,
      type: row.type,
      amount: row.amount,
      currency: "USD",
      status: "POSTED",
      occurredAt
    }
  });
}

await prisma.appNotification.createMany({
  data: [
    {
      ownerId: client.id,
      title: "欢迎使用私人银行门户",
      body: "您的账户已可在门户中查看，历史流水与持仓均已同步。",
      level: "INFO"
    },
    {
      ownerId: client.id,
      title: "安全提醒：警惕冒充银行的诈骗",
      body: "银行不会通过电话或短信索要密码、验证码，也不会要求您向陌生账户转账。",
      level: "WARNING"
    }
  ]
});

const jti = randomUUID();
await prisma.appSession.create({
  data: {
    subjectId: client.id,
    subjectType: "client",
    jtiHash: createHash("sha256").update(jti).digest("hex"),
    expiresAt: new Date(Date.now() + 12 * 3600_000)
  }
});
const body = Buffer.from(
  JSON.stringify({ uid: client.id, exp: Date.now() + 12 * 3600_000, jti }),
  "utf8"
).toString("base64url");
const cookie = `${body}.${createHmac("sha256", `client:${process.env.AUTH_SECRET ?? ""}`).update(body).digest("base64url")}`;

console.log(JSON.stringify({ email: EMAIL, password: PASSWORD, clientNumber: client.clientNumber, cookie }, null, 1));
await prisma.$disconnect();