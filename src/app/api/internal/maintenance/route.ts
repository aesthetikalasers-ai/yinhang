import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runApprovalMaintenance } from "@/lib/operator/approval-maintenance";
import { pruneRateLimits } from "@/lib/security/rate-limit";
import { cleanupStatements, runMonthlyStatements } from "@/lib/statements/jobs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Internal maintenance endpoint.
 *
 * Call it from a scheduler (Vercel Cron, GitHub Actions, systemd timer):
 *
 *   POST /api/internal/maintenance
 *   Authorization: Bearer $CRON_SECRET
 *
 * It expires approvals and releases their holds, sends the one reminder, then
 * generates the previous month's statements and deletes archives outside the
 * retention window. Every step is independently best-effort and reported.
 */
function authorised(request: Request): boolean {
  const expected = process.env.CRON_SECRET || process.env.HEALTH_TOKEN || "";
  if (expected.length < 16) return false;

  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(given, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

async function run(): Promise<NextResponse> {
  const started = Date.now();
  const result: Record<string, unknown> = { ok: true };

  try {
    await runApprovalMaintenance();
    result.approvals = { ok: true };
  } catch (error) {
    result.approvals = { ok: false, error: error instanceof Error ? error.message : "unknown" };
  }

  if (process.env.STATEMENT_AUTO !== "0") {
    try {
      result.statements = await runMonthlyStatements();
    } catch (error) {
      result.statements = { ok: false, error: error instanceof Error ? error.message : "unknown" };
    }
  }

  const retention = Number(process.env.STATEMENT_RETENTION_MONTHS ?? 24);
  try {
    result.cleanup = await cleanupStatements(retention);
  } catch (error) {
    result.cleanup = { ok: false, error: error instanceof Error ? error.message : "unknown" };
  }

  try {
    result.rateLimits = { ok: true, pruned: await pruneRateLimits() };
  } catch (error) {
    result.rateLimits = { ok: false, error: error instanceof Error ? error.message : "unknown" };
  }

  result.ms = Date.now() - started;
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request): Promise<NextResponse> {
  if (!authorised(request)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  return run();
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!authorised(request)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  return run();
}
