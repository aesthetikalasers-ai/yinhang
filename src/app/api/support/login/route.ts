import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getOperator } from "@/lib/operator/current";
import { isSupportOversight } from "@/lib/support/access";
import { activeThreads, type GuestThread } from "@/lib/support/guest";
import { rateLimit } from "@/lib/security/rate-limit";
import { readJson, updateJson } from "@/lib/storage/json-store";

const scope = "login-help";
const cookie = "login_help";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function tickets() {
  return activeThreads(await readJson<GuestThread[]>(scope, []));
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
  const target = req.nextUrl.searchParams.get("desk");
  if (target !== null && !(await supervisor())) return json({}, 403);
  if (target === null) {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || req.headers.get("x-real-ip") || "unknown";
    if (!(await rateLimit("guest:" + digest(ip), 20, 60000)).ok) return json({}, 429);
  }
  if (Number(req.headers.get("content-length")) > 4096) return json({}, 413);
  const body = (await req.text()).trim();
  if (!body || body.length > 500 || body.includes("\0")) return json({}, 400);

  const task = queue.then(() => updateJson<GuestThread[], NextResponse>(scope, [], stored => {
    const rows = activeThreads(stored);
    const token = req.cookies.get(cookie)?.value || randomBytes(32).toString("hex");
    const id = target ?? digest(token);
    const thread = rows.find(t => t.id === id);
    if (target !== null && !thread) return { result: json({}, 404) };
    if (!thread && rows.length >= 500) return { result: json({}, 429) };
    const messages = [...(thread?.messages ?? []), { staff: target !== null, body, time: Date.now() }];
    const next = { id, messages: messages.slice(-50) };
    const data = [next, ...rows.filter(t => t.id !== id)];
    const result = json(target === null ? [next] : data);
    if (target === null) result.cookies.set(cookie, token, {
      httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
      path: "/api/support/login", maxAge: 86400
    });
    return { data, result };
  }));
  queue = task.then(() => undefined, () => undefined);
  return task;
}
