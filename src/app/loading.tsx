import { BrandLockup } from "@/components/brand-logo";

/**
 * First paint while a route's data is in flight.
 *
 * A cold serverless start can take a couple of seconds, so this shows the brand
 * and a shaped placeholder rather than an empty page. It is deliberately
 * language-neutral: it renders before the locale cookie has been read.
 */
export default function Loading() {
  return (
    <main className="standalone-page" aria-busy="true" aria-label="Loading">
      <section className="standalone-card" style={{ width: "min(460px, 100%)" }}>
        <BrandLockup caption="Private wealth" height={34} />
        <div className="skeleton" style={{ height: 22, width: "56%", marginTop: 26 }} />
        <div className="skeleton" style={{ height: 11, width: "86%", marginTop: 18 }} />
        <div className="skeleton" style={{ height: 11, width: "64%", marginTop: 10 }} />
        <div className="skeleton" style={{ height: 34, width: "100%", marginTop: 26, borderRadius: 8 }} />
      </section>
    </main>
  );
}
