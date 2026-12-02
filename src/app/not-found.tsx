import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="standalone-page">
      <section className="standalone-card" style={{ width: "min(520px, 100%)" }}>
        <div className="eyebrow">404 · Page not found</div>
        <h1 className="page-title" style={{ marginTop: 12 }}>This page is unavailable.</h1>
        <p className="page-subtitle" style={{ marginTop: 12 }}>The address may be incorrect, or the page you requested is not available.</p>
        <Link href="/" className="standalone-link" style={{ marginTop: 24, maxWidth: 220 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><ArrowLeft size={15} /> Return to overview</span>
        </Link>
      </section>
    </main>
  );
}
