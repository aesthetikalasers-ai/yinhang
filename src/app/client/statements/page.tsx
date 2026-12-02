import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { StatementsArchive } from "@/components/statements-archive";
import { getClientDataset } from "@/lib/client-dataset";

export default async function ClientStatementsPage() {
  const { statements, client } = await getClientDataset();
  const issued = statements.filter((s) => s.status === "Issued");
  const pages = issued.reduce((sum, s) => sum + s.pages, 0);
  const latest = issued[0] ?? null;
  const nextScheduled = statements.find((s) => s.status === "Draft");

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: "Client portal", href: "/client" }, { label: "Statements" }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">Client portal · Statements</div>
          <h1 className="page-title">Statements</h1>
          <p className="page-subtitle">Issued consolidated and portfolio statements for {client.clientNumber}.</p>
        </div>
        <span className="data-status"><span className="status-dot" /> {issued.length} issued documents</span>
      </div>

      <section className="kpi-strip">
        <article className="panel kpi-card kpi-primary">
          <span className="kpi-label">Statements issued</span>
          <strong className="kpi-value">{issued.length}</strong>
          <span className="kpi-delta positive">{pages} pages in total</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Latest statement</span>
          <strong className="kpi-value">{latest?.periodLabel ?? "—"}</strong>
          <span className="kpi-foot">{latest?.issuedOn ? `Issued ${latest.issuedOn}` : "No statement issued yet"}</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Next scheduled</span>
          <strong className="kpi-value">{nextScheduled?.scheduledFor ?? "—"}</strong>
          <span className="kpi-foot">
            {nextScheduled ? `${nextScheduled.periodLabel} consolidated statement` : "No statement scheduled"}
          </span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Delivery</span>
          <strong className="kpi-value">Secure</strong>
          <span className="kpi-foot">Portal inbox · encrypted archive</span>
        </article>
      </section>

      <div className="section-heading">
        <div>
          <h2 className="section-title">Statement archive</h2>
          <p className="section-caption">Consolidated and portfolio reporting by period</p>
        </div>
      </div>
      <StatementsArchive statements={statements} />
    </AppShell>
  );
}
