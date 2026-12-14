import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getOperator } from "@/lib/operator/current";
import { isSupportOversight } from "@/lib/support/access";
import { readJson, writeJson } from "@/lib/storage/json-store";

const scope = "login-help";
const cookie = "login_help";
type Ticket = { id: string; issue: number; reply: number | null; time: number };
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function tickets() {
  return (await readJson<Ticket[]>(scope, [])).filter(t => t.time > Date.now() - 86400000);
}

async function supervisor() {
  const operator = await getOperator();
  return operator && await isSupportOversight(operator);
}

export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.has("desk")) {
    if (!(await supervisor())) return json({}, 403);
    return json(await tickets());
  }
  const token = req.cookies.get(cookie)?.value;
  if (!token) return json([]);
  const id = digest(token);
  return json((await tickets()).filter(t => t.id === id));
}

let queue = Promise.resolve();
export async function POST(req: NextRequest) {
  if (req.headers.get("x-login-help") !== "1" || req.headers.get("sec-fetch-site") === "cross-site")
    return json({}, 403);
  const value = req.nextUrl.searchParams.get("choice");
  if (!value || !/^[012]$/.test(value)) return json({}, 400);
  const choice = Number(value);
  const target = req.nextUrl.searchParams.get("desk");
  if (target !== null && !(await supervisor())) return json({}, 403);

  const task = queue.then(async () => {
    const rows = await tickets();
    if (target !== null) {
      const row = rows.find(t => t.id === target);
      if (!row) return json({}, 404);
      row.reply = choice;
      await writeJson(scope, rows);
      return json(rows);
    }
    const old = digest(req.cookies.get(cookie)?.value ?? "");
    const now = Date.now();
    if (rows.some(t => t.id === old && now - t.time < 30000) ||
        rows.filter(t => now - t.time < 60000).length >= 30) return json({}, 429);
    const token = randomBytes(32).toString("hex");
    const ticket = { id: digest(token), issue: choice, reply: null, time: now };
    await writeJson(scope, [ticket, ...rows.filter(t => t.id !== old)].slice(0, 500));
    const response = json([ticket]);
    response.cookies.set(cookie, token, {
      httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
      path: "/api/support/login", maxAge: 86400
    });
    return response;
  });
  queue = task.then(() => undefined, () => undefined);
  return task;
}
