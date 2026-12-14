import { createHash, randomBytes, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getOperator } from "@/lib/operator/current";
import { isSupportOversight } from "@/lib/support/access";
import { isDatabaseConfigured } from "@/lib/db";
import { dataFile, ensureDataDir } from "@/lib/storage/data-dir";
import { readJson, updateJson } from "@/lib/storage/json-store";
import { isAllowedAttachmentType } from "@/lib/support/limits";
import { deleteAttachment, isStorageConfigured, signAttachment, uploadAttachment } from "@/lib/support/storage";
import { GUEST_FILE_LIMIT, type GuestAttachment, type GuestThread } from "@/lib/support/guest-types";

const scope = "login-help";
const cookie = "login_help";
const lifetime = 7 * 24 * 60 * 60;
const noCache = { "Cache-Control": "private, no-store" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noCache });

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function active(rows: GuestThread[], now = Date.now()) {
  return rows.filter(thread => thread.time > now - lifetime * 1000);
}

async function supervisor() {
  const operator = await getOperator();
  return operator && await isSupportOversight(operator);
}

function localFile(id: string) {
  return dataFile(`guest-support-${id}.bin`);
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const desk = params.has("desk");
  if (desk && !(await supervisor())) return json({}, 403);
  const token = request.cookies.get(cookie)?.value;
  const threads = active(await readJson<GuestThread[]>(scope, []));
  const visible = desk ? threads : token ? threads.filter(thread => thread.id === digest(token)) : [];

  const file = params.get("file");
  if (!file) return json(visible);
  const attachment = visible.flatMap(thread => thread.messages ?? [])
    .find(message => message.attachment?.id === file)?.attachment;
  if (!attachment) return json({}, 404);

  if (attachment.path) {
    const url = await signAttachment(attachment.path);
    if (!url) return json({}, 503);
    return NextResponse.redirect(url, { headers: noCache });
  }

  try {
    const bytes = await fs.readFile(localFile(attachment.id));
    const filename = attachment.name.replace(/[^a-z0-9_. -]/gi, "_");
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        ...noCache,
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return json({}, 404);
  }
}

let writeQueue = Promise.resolve();

async function saveAttachment(file: File, threadId: string): Promise<GuestAttachment> {
  const id = randomUUID();
  const name = file.name.slice(0, 120) || "attachment";
  const bytes = await file.arrayBuffer();
  if (isStorageConfigured()) {
    const { path } = await uploadAttachment({ clientId: `guest-${threadId}`, name, type: file.type, bytes });
    return { id, name, type: file.type, path };
  }
  await ensureDataDir();
  await fs.writeFile(localFile(id), new Uint8Array(bytes));
  return { id, name, type: file.type, path: "" };
}

export async function POST(request: NextRequest) {
  if (request.headers.get("x-login-help") !== "1" || request.headers.get("sec-fetch-site") === "cross-site")
    return json({}, 403);
  if (Number(request.headers.get("content-length")) > GUEST_FILE_LIMIT + 32 * 1024)
    return json({ error: "FILE_TOO_LARGE" }, 413);

  const target = request.nextUrl.searchParams.get("desk");
  const desk = target !== null;
  if (desk && !(await supervisor())) return json({}, 403);

  const form = await request.formData().catch(() => null);
  if (!form) return json({}, 400);
  const input = form.get("body");
  const body = typeof input === "string" ? input.trim() : "";
  const file = form.get("file");
  if ((!body && !(file instanceof File)) || body.length > 4000) return json({}, 400);
  if (file instanceof File) {
    if (!file.size || file.size > GUEST_FILE_LIMIT) return json({ error: "FILE_TOO_LARGE" }, 413);
    if (!isAllowedAttachmentType(file.type)) return json({ error: "FILE_TYPE" }, 415);
    if (isDatabaseConfigured() && !isStorageConfigured()) return json({ error: "FILES_UNAVAILABLE" }, 503);
  }

  const token = request.cookies.get(cookie)?.value ?? randomBytes(32).toString("hex");
  const id = target ?? digest(token);
  let attachment: GuestAttachment | undefined;
  try {
    if (file instanceof File) attachment = await saveAttachment(file, id);
    const task = writeQueue.then(() =>
      updateJson<GuestThread[], { status: number; threads?: GuestThread[] }>(scope, [], (stored) => {
        const now = Date.now();
        const rows = active(stored, now);
        const current = rows.find(thread => thread.id === id);
        if (desk && !current) return { result: { status: 404 } };
        if (!current && (rows.length >= 500 || rows.filter(thread => now - thread.time < 60000).length >= 30))
          return { result: { status: 429 } };
        const messages = current?.messages ?? [];
        if ((!desk && messages.length && now - messages[messages.length - 1].time < 1000) || messages.length >= 200)
          return { result: { status: 429 } };
        const updated: GuestThread = {
          ...current,
          id,
          time: now,
          messages: [...messages, { id: randomUUID(), role: desk ? "operator" : "guest", time: now, body, attachment }]
        };
        const value = [updated, ...rows.filter(thread => thread.id !== id)];
        return { value, result: { status: 200, threads: desk ? value : [updated] } };
      })
    );
    writeQueue = task.then(() => undefined, () => undefined);
    const result = await task;
    if (result.status === 200) {
      const response = json(result.threads);
      if (!desk) response.cookies.set(cookie, token, {
        httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
        path: "/api/support/login", maxAge: lifetime
      });
      return response;
    }
    if (attachment) await discard(attachment);
    return json({}, result.status);
  } catch (error) {
    if (attachment) await discard(attachment);
    console.error("[guest-support] send failed", error);
    return json({}, 503);
  }
}

async function discard(file: GuestAttachment) {
  if (file.path) await deleteAttachment(file.path);
  else await fs.unlink(localFile(file.id)).catch(() => undefined);
}
