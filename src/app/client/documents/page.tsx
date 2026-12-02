import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { DocumentLibrary } from "@/components/document-library";
import { getClientDataset } from "@/lib/client-dataset";

export default async function ClientDocumentsPage() {
  const { documents, client } = await getClientDataset();

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: "Client portal", href: "/client" }, { label: "Documents" }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">Client portal · Documents</div>
          <h1 className="page-title">Documents</h1>
          <p className="page-subtitle">Identity, legal, mandate and tax documents held in the secure archive.</p>
        </div>
        <span className="data-status"><span className="status-dot" /> Encrypted archive</span>
      </div>

      <section className="kpi-strip">
        <article className="panel kpi-card kpi-primary">
          <span className="kpi-label">Documents on file</span>
          <strong className="kpi-value">{documents.length}</strong>
          <span className="kpi-delta positive">All verified</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Identity</span>
          <strong className="kpi-value">{documents.filter((d) => d.category === "Identity").length}</strong>
          <span className="kpi-foot">Passport and proof of address</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Legal and mandate</span>
          <strong className="kpi-value">{documents.filter((d) => ["Legal", "Mandate"].includes(d.category)).length}</strong>
          <span className="kpi-foot">Trust deed and policy statement</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">Tax</span>
          <strong className="kpi-value">{documents.filter((d) => d.category === "Tax").length}</strong>
          <span className="kpi-foot">Residency certification</span>
        </article>
      </section>

      <DocumentLibrary documents={documents} businessDate={client.valuationDate} />
    </AppShell>
  );
}
