"use client";

import Link from "next/link";
import { AlertCircle, LayoutDashboard, RotateCcw } from "lucide-react";
import { BrandLockup } from "@/components/brand-logo";

/**
 * Client-area boundary.
 *
 * Scoped to `/client` so a failed page read is caught here first: the visitor
 * gets a branded, in-context screen that keeps them inside the portal, with a
 * retry that re-runs only this segment and a way back to the overview. The
 * digest is the only identifier Next exposes in production, so it is surfaced as
 * a support reference — never the error message itself.
 */
export default function ClientError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="standalone-page">
      <section className="standalone-card" style={{ width: "min(560px, 100%)" }}>
        <div style={{ marginBottom: 22 }}>
          <BrandLockup caption="Private wealth" height={34} />
        </div>

        <span className="empty-icon"><AlertCircle size={19} /></span>
        <h1 className="page-title" style={{ marginTop: 18, fontSize: 27 }}>
          We could not load this page.
        </h1>
        <p className="page-subtitle" style={{ marginTop: 12 }}>
          Your positions, balances and instructions are unaffected — nothing was changed. Retry the
          page, or return to the overview. If the problem continues, contact your relationship team
          through secure messages.
        </p>

        <div className="empty-actions" style={{ marginTop: 22, justifyContent: "flex-start" }}>
          <button type="button" onClick={() => reset()} className="primary-action large">
            <RotateCcw size={14} aria-hidden="true" /> Try again
          </button>
          <Link className="row-action" href="/client">
            <LayoutDashboard size={13} aria-hidden="true" /> Back to overview
          </Link>
        </div>

        {error.digest && (
          <p className="footnote" style={{ marginTop: 18 }}>
            Reference for support: <code>{error.digest}</code>
          </p>
        )}
      </section>
    </main>
  );
}