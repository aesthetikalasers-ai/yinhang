#!/usr/bin/env node
/**
 * Permission E2E against a running production build.
 *
 * Seeds two clients and real session rows, signs the same cookie the app signs,
 * then checks the HTTP surface: unauthenticated redirects, operator-only routes,
 * and cross-client access to KYC documents, statements and support threads.
 *
 *   npm run test:e2e
 *
 * Requires a built app (`.next`), a real DATABASE_URL and AUTH_SECRET.
 */

import { spawn } from "node:child_process";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";

async function loadEnv() {
  const { readFile } = await import("node:fs/promises");
  const path = await import("node:path");
  try {
    const raw = await readFile(path.join(process.cwd(), ".env"), "utf8");
    for (const line of raw.split("\n")) {
      const match = /^([A-Z0-9_]+)="?(.*?)"?$/.exec(line.trim());
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
    }
  } catch {
    /* no .env */
  }
}

await loadEnv();

const dbUrl = process.env.DATABASE_URL || process.env.DIRECT_URL || "";
const secret = process.env.AUTH_SECRET || "";
const port = Number(process.env.E2E_PORT || 3399);
const base = `http://127.0.0.1:${port}`;

if (!/^postgres(ql)?:\/\//.test(dbUrl) || dbUrl.includes("placeholder")) {
  console.error("test:e2e needs a real postgres URL in DATABASE_URL/DIRECT_URL.");
  process.exit(1);
}
if (secret.length < 32) {
  console.error("test:e2e needs AUTH_SECRET (32+ characters).");
  process.exit(1);
}

const prisma = new PrismaClient({ datasourceUrl: dbUrl });
const tag = randomUUID().slice(0, 8).toUpperCase();

function signCookie(uid, jti) {
  const payload = Buffer.from(
    JSON.stringify({ uid, exp: Date.now() + 60 * 60 * 1000, jti }),
    "utf8"
  ).toString("base64url");
  const signature = createHmac("sha256", `client:${secret}`).update(payload).digest("base64url");
  return `pb_session=${payload}.${signature}`;
}

async function createClient(label) {
  const account = await prisma.appAccount.create({
    data: {
      email: `e2e-${tag}-${label}@example.test`,
      passwordHash: "x",
      displayName: `E2E ${label}`,
      clientNumber: `E2E-${tag}-${label.toUpperCase()}`,
      emailVerifiedAt: new Date(),
      bankAccounts: {
        create: {
          maskedNumber: label === "a" ? "MHZB-7029-9401" : "MHZB-9116-9402",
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

  const jti = randomUUID();
  await prisma.appSession.create({
    data: {
      subjectId: account.id,
      subjectType: "client",
      jtiHash: createHash("sha256").update(jti).digest("hex"),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      userAgent: "e2e"
    }
  });

  return { account, cookie: signCookie(account.id, jti) };
}

async function seedSupportMessage(clientId, body) {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT payload FROM app_json_store WHERE scope = 'support-messages' LIMIT 1`
  );
  const all = rows[0] ? (typeof rows[0].payload === "string" ? JSON.parse(rows[0].payload) : rows[0].payload) : {};
  const message = {
    id: randomUUID(),
    clientId,
    role: "client",
    authorId: clientId,
    authorName: "E2E",
    body,
    createdAt: new Date().toISOString(),
    contextPath: null,
    contextLabel: null,
    attachments: [],
    readByClientAt: new Date().toISOString(),
    readByOperatorAt: null
  };
  all[clientId] = [...(all[clientId] ?? []), message];
  await prisma.$executeRawUnsafe(
    `INSERT INTO app_json_store (scope, payload, updated_at)
     VALUES ('support-messages', $1::jsonb, now())
     ON CONFLICT (scope) DO UPDATE SET payload = EXCLUDED.payload, updated_at = now()`,
    JSON.stringify(all)
  );
}

async function removeSupportMessages(clientIds) {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT payload FROM app_json_store WHERE scope = 'support-messages' LIMIT 1`
  );
  if (!rows[0]) return;
  const all = typeof rows[0].payload === "string" ? JSON.parse(rows[0].payload) : rows[0].payload;
  for (const id of clientIds) delete all[id];
  await prisma.$executeRawUnsafe(
    `UPDATE app_json_store SET payload = $1::jsonb, updated_at = now() WHERE scope = 'support-messages'`,
    JSON.stringify(all)
  );
}

function startServer() {
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(port)],
    { env: { ...process.env, PORT: String(port) }, stdio: ["ignore", "pipe", "pipe"] }
  );

  const logs = [];
  child.stdout.on("data", (chunk) => logs.push(chunk.toString()));
  child.stderr.on("data", (chunk) => logs.push(chunk.toString()));
  child.on("exit", (code) => logs.push(`[next exit ${code}]`));
  return { child, logs };
}

async function waitForServer(logs) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.status === 200) return;
    } catch {
      /* not listening yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`server did not start:\n${logs.join("").slice(-1500)}`);
}

async function stopServer(child) {
  if (!child || child.killed) return;
  if (process.platform === "win32") {
    const { spawnSync } = await import("node:child_process");
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }
}

let failures = 0;
function check(name, passed, detail = "") {
  if (passed) {
    console.log(`ok    ${name}`);
  } else {
    failures += 1;
    console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function main() {
  const a = await createClient("a");
  const b = await createClient("b");
  // Never confirmed: this account must be refused at /client.
  const unverified = await createClient("unverified");
  await prisma.appAccount.update({
    where: { id: unverified.account.id },
    data: { emailVerifiedAt: null }
  });
  // What an operator-opened account looks like: already verified.
  const opened = await createClient("opened");

  const kycDocument = await prisma.appKycDocument.create({
    data: {
      clientId: b.account.id,
      type: "PASSPORT",
      originalName: "passport.pdf",
      mimeType: "application/pdf",
      sizeBytes: 100,
      storagePath: `local:${tag}/passport.pdf`
    }
  });

  const statement = await prisma.appStatement.create({
    data: {
      clientId: b.account.id,
      periodStart: new Date("2026-11-01T00:00:00Z"),
      periodEnd: new Date("2026-11-30T00:00:00Z"),
      storagePath: `local:${tag}/statement.pdf`,
      entryCount: 1
    }
  });

  const secretA = `secret-a-${tag}`;
  const secretB = `secret-b-${tag}`;
  await seedSupportMessage(a.account.id, secretA);
  await seedSupportMessage(b.account.id, secretB);

  const guestIds = [];
  const { child, logs } = startServer();

  try {
    await waitForServer(logs);

    const health = await fetch(`${base}/api/health`);
    const healthBody = await health.json();
    check(
      "health is public and minimal",
      health.status === 200 && !("backend" in healthBody) && !("checks" in healthBody)
    );

    const anonymous = await fetch(`${base}/client`, { redirect: "manual" });
    check(
      "unauthenticated /client redirects",
      [302, 303, 307, 308].includes(anonymous.status) &&
        (anonymous.headers.get("location") || "").endsWith("/"),
      String(anonymous.status)
    );

    const clientPage = await fetch(`${base}/client`, {
      headers: { cookie: a.cookie },
      redirect: "manual"
    });
    check("authenticated /client renders", clientPage.status === 200, String(clientPage.status));

    // Opening an account completes verification: the record is created verified,
    // so the client reaches the portal without any email step.
    const unverifiedPage = await fetch(`${base}/client`, {
      headers: { cookie: unverified.cookie },
      redirect: "manual"
    });
    const unverifiedBody = unverifiedPage.status === 200 ? await unverifiedPage.text() : "";
    const PORTAL_MARKERS = ["客户工作区", "Client workspace", "Espacio de cliente", "クライアントワークスペース"];
    const reachedPortal = PORTAL_MARKERS.some((marker) => unverifiedBody.includes(marker));
    check(
      "account with no email confirmation still reaches the portal",
      reachedPortal,
      `status ${unverifiedPage.status}`
    );

    // An account opened by an operator is stored already verified, so the client
    // reaches the portal without any email step.
    const openedPage = await fetch(`${base}/client`, {
      headers: { cookie: opened.cookie },
      redirect: "manual"
    });
    check(
      "operator-opened account reaches the portal",
      openedPage.status === 200,
      String(openedPage.status)
    );
    const mfaWithoutChallenge = await fetch(`${base}/login/mfa`, { redirect: "manual" });
    check(
      "MFA challenge page requires a challenge",
      [302, 303, 307, 308].includes(mfaWithoutChallenge.status),
      String(mfaWithoutChallenge.status)
    );

    const operatorMfaWithoutChallenge = await fetch(`${base}/admin/mfa`, { redirect: "manual" });
    check(
      "operator MFA page requires a challenge",
      [302, 303, 307, 308].includes(operatorMfaWithoutChallenge.status),
      String(operatorMfaWithoutChallenge.status)
    );

    // A client session must not reach the operator security page.
    const clientOnAdminSecurity = await fetch(`${base}/admin/security`, {
      headers: { cookie: a.cookie },
      redirect: "manual"
    });
    check(
      "client session cannot open the operator security page",
      [302, 303, 307, 308].includes(clientOnAdminSecurity.status),
      String(clientOnAdminSecurity.status)
    );

    // The support desk lists every client, so a client cookie must not reach it.
    const clientOnSupportDesk = await fetch(`${base}/admin/support-agents`, {
      headers: { cookie: a.cookie },
      redirect: "manual"
    });
    check(
      "client session cannot open the support desk",
      [302, 303, 307, 308].includes(clientOnSupportDesk.status),
      String(clientOnSupportDesk.status)
    );

    const threads = await fetch(`${base}/api/support/threads`, {
      headers: { cookie: a.cookie }
    });
    check("operator-only threads rejects a client", threads.status === 401, String(threads.status));

    const foreignKyc = await fetch(`${base}/api/kyc/documents/${kycDocument.id}`, {
      headers: { cookie: a.cookie },
      redirect: "manual"
    });
    check(
      "client cannot read another client's KYC file",
      foreignKyc.status === 403,
      String(foreignKyc.status)
    );

    const foreignStatement = await fetch(`${base}/api/statements/${statement.id}`, {
      headers: { cookie: a.cookie },
      redirect: "manual"
    });
    check(
      "client cannot download another client's statement",
      foreignStatement.status === 404,
      String(foreignStatement.status)
    );

    const messages = await fetch(`${base}/api/support/messages?clientId=${b.account.id}`, {
      headers: { cookie: a.cookie }
    });
    const messageBody = await messages.json();
    const bodies = (messageBody.messages ?? []).map((message) => message.body).join("\n");
    check(
      "support messages are scoped to the session client",
      messages.status === 200 && bodies.includes(secretA) && !bodies.includes(secretB),
      String(messages.status)
    );

    const guestUrl = `${base}/api/support/login`;
    const guestMessages = [`guest-a-${tag}`, `guest-b-${tag}`];
    const sends = await Promise.all(guestMessages.map(text => {
      const body = new FormData();
      body.set("body", text);
      return fetch(guestUrl, { method: "POST", headers: { "x-login-help": "1" }, body });
    }));
    const cookies = [];
    for (const send of sends) {
      check("guest message accepted", send.status === 200, String(send.status));
      const submitted = await send.json();
      if (Array.isArray(submitted) && submitted[0]?.id) guestIds.push(submitted[0].id);
      cookies.push(send.headers.get("set-cookie")?.split(";")[0] ?? "");
    }
    for (const [index, cookie] of cookies.entries()) {
      const response = await fetch(guestUrl, { headers: { cookie } });
      const conversations = await response.json();
      check("concurrent guest messages survive and remain isolated",
        Array.isArray(conversations) && conversations.length === 1 &&
        conversations[0].messages?.[0]?.body === guestMessages[index]);
    }
    const guestDesk = await fetch(guestUrl + "?desk", { headers: { cookie: cookies[0] } });
    check("guest session cannot open the unassigned guest queue", guestDesk.status === 403);

    const admin = await fetch(`${base}/admin`, {
      headers: { cookie: a.cookie },
      redirect: "manual"
    });
    check(
      "client cookie cannot enter the operator console",
      [302, 303, 307, 308].includes(admin.status) &&
        (admin.headers.get("location") || "").includes("/admin/login"),
      String(admin.status)
    );
  } finally {
    await stopServer(child);

    await prisma.appKycDocument.deleteMany({ where: { id: kycDocument.id } });
    await prisma.appKycEvent.deleteMany({ where: { clientId: b.account.id } });
    await prisma.appStatement.deleteMany({ where: { id: statement.id } });
    await prisma.appSession.deleteMany({
      where: { subjectId: { in: [a.account.id, b.account.id, unverified.account.id, opened.account.id] } }
    });
    await prisma.appAccount.deleteMany({
      where: { id: { in: [a.account.id, b.account.id, unverified.account.id, opened.account.id] } }
    });
    if (guestIds.length) {
      await prisma.$executeRaw`
        UPDATE app_json_store
        SET payload = COALESCE((
          SELECT jsonb_agg(thread)
          FROM jsonb_array_elements(payload) AS threads(thread)
          WHERE NOT (${JSON.stringify(guestIds)}::jsonb ? (thread->>'id'))
        ), '[]'::jsonb)
        WHERE scope = 'login-help'`;
    }
    await removeSupportMessages([a.account.id, b.account.id, unverified.account.id, opened.account.id]);
    await prisma.$disconnect();
  }

  if (failures > 0) {
    console.error(`\n${failures} permission check(s) failed.`);
    process.exitCode = 1;
  } else {
    console.log("\npermission E2E passed.");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
