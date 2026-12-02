import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/user";
import { getOperator } from "@/lib/operator/current";
import {
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  getSupportThread,
  listMessages,
  markSupportRead,
  sendSupportMessage,
  type SupportAttachment
} from "@/lib/support/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Message endpoint used by both the client portal and the operator console.
 *
 * The actor is resolved from the signed cookie on every request; a client can
 * never read or write another client's thread. Polling clients call GET, the
 * SSE stream uses the same store, and POST appends one message.
 */

async function resolveActor(request: Request) {
  const url = new URL(request.url);
  const requestedClientId = url.searchParams.get("clientId")?.trim() ?? "";

  const operator = await getOperator();
  if (operator) {
    if (!requestedClientId) {
      return { error: NextResponse.json({ error: "CLIENT_REQUIRED" }, { status: 400 }) };
    }
    return {
      role: "operator" as const,
      clientId: requestedClientId,
      actorId: operator.id,
      actorName: operator.displayName
    };
  }

  const user = await getSessionUser();
  if (!user) {
    return { error: NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }) };
  }

  return {
    role: "client" as const,
    clientId: user.id,
    actorId: user.id,
    actorName: user.displayName
  };
}

export async function GET(request: Request) {
  const actor = await resolveActor(request);
  if ("error" in actor) return actor.error;

  await markSupportRead(actor.clientId, actor.role);
  const [messages, thread] = await Promise.all([
    listMessages(actor.clientId),
    getSupportThread(actor.clientId)
  ]);

  const after = new URL(request.url).searchParams.get("after");
  const visible = after
    ? messages.filter((message) => message.createdAt > after)
    : messages;

  return NextResponse.json(
    { messages: visible, thread, serverTime: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const actor = await resolveActor(request);
  if ("error" in actor) return actor.error;

  let payload: {
    body?: unknown;
    contextPath?: unknown;
    contextLabel?: unknown;
    attachments?: unknown;
  };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const body = typeof payload.body === "string" ? payload.body.trim() : "";
  const attachments = Array.isArray(payload.attachments)
    ? (payload.attachments.slice(0, MAX_ATTACHMENTS) as SupportAttachment[])
    : [];

  if (!body && attachments.length === 0) {
    return NextResponse.json({ error: "EMPTY_MESSAGE" }, { status: 400 });
  }

  // A message is capped so one upload cannot exhaust the request or the thread.
  const totalBytes = attachments.reduce(
    (sum, item) => sum + (typeof item?.size === "number" ? item.size : 0),
    0
  );
  if (totalBytes > MAX_ATTACHMENT_BYTES * MAX_ATTACHMENTS) {
    return NextResponse.json({ error: "ATTACHMENTS_TOO_LARGE" }, { status: 413 });
  }

  const message = await sendSupportMessage({
    clientId: actor.clientId,
    role: actor.role,
    authorId: actor.actorId,
    authorName: actor.actorName,
    body,
    contextPath: typeof payload.contextPath === "string" ? payload.contextPath : null,
    contextLabel: typeof payload.contextLabel === "string" ? payload.contextLabel : null,
    attachments
  });

  const thread = await getSupportThread(actor.clientId);
  return NextResponse.json({ message, thread }, { headers: { "Cache-Control": "no-store" } });
}
