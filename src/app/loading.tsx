import { BrandLockup } from "@/components/brand-logo";
import { getI18n } from "@/lib/i18n";

/**
 * First paint while a route's data is in flight.
 *
 * A cold serverless start can take a couple of seconds, so this shows the brand
 * and a shaped placeholder rather than an empty page. The caption follows the
 * locale cookie, so a Chinese session never flashes an English label.
 */
export default async function Loading() {
  const { t } = await getI18n();

  return (
    <main className="standalone-page" aria-busy="true" aria-label="Loading">
      <section className="standalone-card" style={{ width: "min(460px, 100%)" }}>
        <BrandLockup caption={t("brand.privateWealth")} height={34} />
        <div className="skeleton" style={{ height: 22, width: "56%", marginTop: 26 }} />
        <div className="skeleton" style={{ height: 11, width: "86%", marginTop: 18 }} />
        <div className="skeleton" style={{ height: 11, width: "64%", marginTop: 10 }} />
        <div className="skeleton" style={{ height: 34, width: "100%", marginTop: 26, borderRadius: 8 }} />
      </section>
    </main>
  );
}
