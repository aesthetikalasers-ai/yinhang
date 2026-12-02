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
 * A preview deployment that was created without the environment variables will
 * quietly fall back to the file stores and look like an empty bank. This
 * endpoint states which backend the running instance actually picked, without
 * exposing any value, so the answer is one request away on production, preview
 * and local alike.
 *
 * `?db=1` additionally runs one round trip and reports how long it took, which
 * separates "misconfigured" from "configured but slow or unreachable".
 */
export async function GET(request: Request) {
  const database = isDatabaseConfigured();
  const authSecret = (process.env.AUTH_SECRET ?? "").length >= 32;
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
      /** Which host and port the queries actually use. */
      runtime: runtimeTarget(),
      ...(probe ? { probe } : {}),
      defaultLocale
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
