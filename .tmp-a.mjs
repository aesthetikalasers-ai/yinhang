import { PrismaClient } from "@prisma/client";
import { randomUUID, createHash, createHmac } from "node:crypto";
import { writeFile } from "node:fs/promises";
const prisma = new PrismaClient();
const a = await prisma.appAccount.findUnique({ where: { email: "rrdfcdf@gmail.com" } });
const jti = randomUUID();
await prisma.appSession.create({
  data: { subjectId: a.id, subjectType: "client", jtiHash: createHash("sha256").update(jti).digest("hex"), expiresAt: new Date(Date.now() + 3600_000), userAgent: "accounts-review" }
});
const secret = process.env.AUTH_SECRET;
const key = secret && secret.length >= 32 ? `client:${secret}` : "client:development-only-secret-do-not-use-in-production";
const body = Buffer.from(JSON.stringify({ uid: a.id, exp: Date.now() + 3600_000, jti }), "utf8").toString("base64url");
await writeFile(".data/.a-cookie.txt", `${body}.${createHmac("sha256", key).update(body).digest("base64url")}`);
console.log("ok");
await prisma.$disconnect();
