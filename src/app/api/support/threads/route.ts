import { NextResponse } from "next/server";
import { getOperator } from "@/lib/operator/current";
import { listSupportThreads } from "@/lib/support/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Operator-only conversation list, ordered by unread then latest message. */
export async function GET() {
  const operator = await getOperator();
  if (!operator) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const threads = await listSupportThreads();
  return NextResponse.json(
    { threads, serverTime: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
