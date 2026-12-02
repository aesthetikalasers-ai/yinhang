/**
 * Content-area placeholder for the client workspace.
 *
 * The chrome (sidebar, header) is rendered by the shell, so this only fills the
 * content column. Keeping the shell on screen makes navigation feel immediate
 * even when the first serverless request is cold.
 */
export default function ClientLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton" style={{ height: 10, width: 120, marginBottom: 14 }} />
      <div className="skeleton" style={{ height: 30, width: "34%", marginBottom: 10 }} />
      <div className="skeleton" style={{ height: 11, width: "52%", marginBottom: 26 }} />

      <div className="kpi-strip">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="panel kpi-card">
            <div className="skeleton" style={{ height: 9, width: "46%" }} />
            <div className="skeleton" style={{ height: 22, width: "66%", marginTop: 14 }} />
          </div>
        ))}
      </div>

      <div className="dashboard-grid client-overview-grid">
        {[0, 1].map((index) => (
          <section key={index} className="panel">
            <div className="panel-head">
              <div className="skeleton" style={{ height: 12, width: 140 }} />
            </div>
            <div className="panel-body">
              <div className="skeleton" style={{ height: 11, width: "88%", marginBottom: 10 }} />
              <div className="skeleton" style={{ height: 11, width: "72%", marginBottom: 10 }} />
              <div className="skeleton" style={{ height: 11, width: "80%" }} />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
