import { NextResponse } from "next/server";
import { resolveSupportActor } from "@/lib/support/actor";
import { markSupportRead } from "@/lib/support/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Explicit read acknowledgement.
 *
 * Fetching a thread must not clear the unread badge — a background poll or an
 * open SSE stream would then mark operator replies as read before the client
 * ever saw them. The UI calls this only while the conversation is visible and
 * the window has focus.
 */
export async function POST(request: Request) {
  const actor = await resolveSupportActor(request);
  if ("error" in actor) return actor.error;

  await markSupportRead(actor.clientId, actor.role);
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}