"use client";

import { BrandLockup } from "@/components/brand-logo";
import { AlertCircle, RotateCcw } from "lucide-react";
import Link from "next/link";

/**
 * Last-resort screen. It keeps the brand, offers a retry, and gives the client a
 * way back to the sign-in page instead of leaving them on a dead end. The digest
 * is the only identifier Next exposes for a production error, so it is shown as
 * a reference the relationship team can quote — never the error itself.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="standalone-page">
      <section
        className="standalone-card"
        style={{ width: "min(520px, 100%)" }}
      >
        <div style={{ marginBottom: 22 }}>
          <BrandLockup caption="Private wealth" height={34} />
        </div>
        <span className="empty-icon">
          <AlertCircle size={19} />
        </span>
        <h1 className="page-title" style={{ marginTop: 18, fontSize: 27 }}>
          We could not load this view.
        </h1>
        <p className="page-subtitle" style={{ marginTop: 12 }}>
          The request did not complete. Nothing was changed on your account —
          try again, and if it keeps happening contact your relationship team
          through secure messages.
        </p>
        <div
          className="empty-actions"
          style={{ marginTop: 22, justifyContent: "flex-start" }}
        >
          <button
            type="button"
            onClick={() => reset()}
            className="primary-action large"
          >
            <RotateCcw size={14} aria-hidden="true" /> Try again
          </button>
          <Link className="row-action muted" href="/">
            Back to sign in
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
