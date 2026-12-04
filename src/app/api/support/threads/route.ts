import { NextResponse } from "next/server";
import { getOperator } from "@/lib/operator/current";
import { supportAgentNameFor, isSupportOversight } from "@/lib/support/access";
import { listSupportThreads } from "@/lib/support/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Operator-only conversation list, ordered by unread then latest message.
 *
 * A support agent receives only the clients assigned to them; a support lead
 * receives the whole book.
 */
export async function GET() {
  const operator = await getOperator();
  if (!operator) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const oversight = await isSupportOversight(operator);
  const threads = await listSupportThreads(
    oversight ? undefined : { supportAgent: supportAgentNameFor(operator) }
  );
  return NextResponse.json(
    { threads, oversight, serverTime: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
