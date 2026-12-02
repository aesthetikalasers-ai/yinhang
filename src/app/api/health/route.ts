import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db";
import { defaultLocale } from "@/lib/i18n/messages/en";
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
 */
export async function GET() {
  const database = isDatabaseConfigured();
  const authSecret = (process.env.AUTH_SECRET ?? "").length >= 32;
  const adminCredentials = Boolean(environmentOperator());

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
        /** `DATA_DIR` points somewhere other than the default `.data/`. */
        customDataDir: Boolean(process.env.DATA_DIR)
      },
      defaultLocale
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
