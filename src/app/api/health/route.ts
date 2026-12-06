import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { isDatabaseConfigured, prisma, runtimeTarget } from "@/lib/db";
import { defaultLocale } from "@/lib/i18n/messages/en";
import { isStorageConfigured } from "@/lib/support/storage";
import { environmentOperator } from "@/lib/operator/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Deployment self-check.
 *
 * The public answer is one boolean: a liveness probe must not disclose which
 * backend an instance picked, let alone the host and port it connects to. The
 * operational detail — backend, checks, runtime, and an optional round trip —
 * requires `Authorization: Bearer $HEALTH_TOKEN`, so the diagnostics stay
 * available to the deploy pipeline without being available to the internet.
 */
function authorised(request: Request): boolean {
  const expected = process.env.HEALTH_TOKEN ?? "";
  if (expected.length < 16) return false;
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(given, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  const database = isDatabaseConfigured();
  const authSecret = (process.env.AUTH_SECRET ?? "").length >= 32;

  if (!authorised(request)) {
    return NextResponse.json(
      { ok: database && authSecret },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const adminCredentials = Boolean(environmentOperator());
  const wantsProbe = new URL(request.url).searchParams.get("db") === "1";

  let probe: { ok: boolean; ms?: number; error?: string } | null = null;
  if (wantsProbe && database) {
    const started = Date.now();
    try {
      await prisma.$queryRawUnsafe("SELECT 1");
      probe = { ok: true, ms: Date.now() - started };
    } catch (error) {
      probe = { ok: false, ms: Date.now() - started, error: (error as Error).message.slice(0, 200) };
    }
  }

  return NextResponse.json(
    {
      ok: database && authSecret,
      backend: database ? "postgres" : "files",
      checks: {
        /** Session cookies can be signed. */
        authSecret,
        /** Prisma stores are active instead of the JSON files. */
        database,
        /** `ADMIN_EMAIL` + `ADMIN_PASSWORD` are usable for the console. */
        adminCredentials,
        /** Attachment uploads reach object storage. */
        storage: isStorageConfigured(),
        /** `DATA_DIR` points somewhere other than the default `.data/`. */
        customDataDir: Boolean(process.env.DATA_DIR),
        /** One-connection pool on serverless hosts. */
        serverlessPool: Boolean(process.env.VERCEL)
      },
      /** Where the rate-limit counters live: shared table vs process memory. */
      rateLimits: database ? "postgres" : "memory",
      /** Which host and port the queries actually use. */
      runtime: runtimeTarget(),
      ...(probe ? { probe } : {}),
      defaultLocale
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
