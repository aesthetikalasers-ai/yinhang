export default function Loading() {
  return (
    <main className="standalone-page" aria-busy="true" aria-label="Loading">
      <section className="standalone-card" style={{ width: "min(520px, 100%)" }}>
        <div className="eyebrow">瑞穗银行</div>
        <div className="skeleton" style={{ height: 28, width: "58%", marginTop: 18 }} />
        <div className="skeleton" style={{ height: 12, width: "82%", marginTop: 18 }} />
        <div className="skeleton" style={{ height: 12, width: "66%", marginTop: 10 }} />
        <p className="panel-note" style={{ marginTop: 26 }}>Loading platform view…</p>
      </section>
    </main>
  );
}
