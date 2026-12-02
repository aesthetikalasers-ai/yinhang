"use client";

import { AlertCircle } from "lucide-react";

export default function Error({
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="standalone-page">
      <section className="standalone-card" style={{ width: "min(520px, 100%)" }}>
        <span className="empty-icon"><AlertCircle size={19} /></span>
        <h1 className="page-title" style={{ marginTop: 18, fontSize: 27 }}>We could not load this view.</h1>
        <p className="page-subtitle" style={{ marginTop: 12 }}>Please try again. Sensitive error details are not displayed in the browser.</p>
        <button
          type="button"
          onClick={() => reset()}
          className="primary-action large"
          style={{ marginTop: 24 }}
        >
          Try again
        </button>
      </section>
    </main>
  );
}
