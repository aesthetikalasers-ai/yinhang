"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertCircle, LayoutDashboard, RotateCcw } from "lucide-react";
import { BrandLockup } from "@/components/brand-logo";
import { errorCopyFromDocument } from "@/lib/i18n/error-copy";

/**
 * Client-area boundary.
 *
 * Scoped to `/client` so a failed page read is caught here first: the visitor
 * gets a branded, in-context screen that keeps them inside the portal, with a
 * retry that re-runs only this segment and a way back to the overview. The
 * digest is the only identifier Next exposes in production, so it is surfaced as
 * a support reference — never the error message itself.
 *
 * Copy follows the portal language: the boundary renders on the client, where the
 * server-rendered `<html lang>` already carries the reader's locale.
 */
export default function ClientError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [copy] = useState(errorCopyFromDocument);

  return (
    <main className="standalone-page">
      <section className="standalone-card" style={{ width: "min(560px, 100%)" }}>
        <div style={{ marginBottom: 22 }}>
          <BrandLockup caption={copy.brandCaption} height={34} />
        </div>

        <span className="empty-icon"><AlertCircle size={19} /></span>
        <h1 className="page-title" style={{ marginTop: 18, fontSize: 27 }}>
          {copy.title}
        </h1>
        <p className="page-subtitle" style={{ marginTop: 12 }}>
          {copy.body}
        </p>

        <div className="empty-actions" style={{ marginTop: 22, justifyContent: "flex-start" }}>
          <button type="button" onClick={() => reset()} className="primary-action large">
            <RotateCcw size={14} aria-hidden="true" /> {copy.retry}
          </button>
          <Link className="row-action" href="/client">
            <LayoutDashboard size={13} aria-hidden="true" /> {copy.backOverview}
          </Link>
        </div>

        {error.digest && (
          <p className="footnote error-reference" style={{ marginTop: 18 }}>
            {copy.reference} <code>{error.digest}</code>
          </p>
        )}
      </section>
    </main>
  );
}
