import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getLocale } from "@/lib/i18n";
import { notFoundCopyFor } from "@/lib/i18n/not-found-copy";

export default async function NotFound() {
  const copy = notFoundCopyFor(await getLocale());

  return (
    <main className="standalone-page">
      <section className="standalone-card" style={{ width: "min(520px, 100%)" }}>
        <div className="eyebrow">{copy.eyebrow}</div>
        <h1 className="page-title" style={{ marginTop: 12 }}>{copy.title}</h1>
        <p className="page-subtitle" style={{ marginTop: 12 }}>{copy.body}</p>
        <Link href="/" className="standalone-link" style={{ marginTop: 24, maxWidth: 220 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <ArrowLeft size={15} /> {copy.back}
          </span>
        </Link>
      </section>
    </main>
  );
}
