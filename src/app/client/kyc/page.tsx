import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck, FileText, Clock } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { KycIdentity, KycSubmit, KycUpload } from "@/components/kyc/kyc-panels";
import { getSessionUser } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n";
import { kycCopyFor } from "@/lib/i18n/kyc-copy";
import { canSubmit, isKycEditable, missingRequirements, toDateInputValue, type KycDocument } from "@/lib/kyc/policy";
import { getKycOverview, type KycOverview } from "@/lib/kyc/store";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.kyc") };
}

export default async function ClientKycPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const { locale, t } = await getI18n();
  const copy = kycCopyFor(locale);

  let overview: KycOverview | null = null;
  try {
    overview = await getKycOverview(user.id);
  } catch {
    overview = null;
  }

  if (!overview) {
    return (
      <AppShell area="client">
        <Breadcrumb items={[{ label: t("nav.overview"), href: "/client" }, { label: copy.title }]} />
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{copy.title}</h2>
              <p className="section-caption">{copy.intro}</p>
            </div>
          </div>
          <p className="ledger-empty ledger-pad" role="status">{copy.unavailable}</p>
        </section>
      </AppShell>
    );
  }

  const documents: KycDocument[] = overview.documents.map((document) => ({
    type: document.type,
    status: document.status
  }));
  const missing = missingRequirements(documents);
  const submitVerdict = canSubmit(overview.status, documents);
  const submitted = overview.status === "UNDER_REVIEW" || overview.status === "SUBMITTED";
  // The pill used to be amber whatever the outcome; an approved case must not
  // look like it is still waiting on the bank.
  const statusTone =
    overview.status === "APPROVED"
      ? "status-approved"
      : overview.status === "REJECTED" || overview.status === "EXPIRED"
        ? "status-rejected"
        : "status-pending";
  // Once submitted, the details and files are read-only: what the bank reviews
  // has to be what the client actually sent.
  const editable = isKycEditable(overview.status);

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: t("nav.overview"), href: "/client" }, { label: copy.title }]} />
      <div className="page-heading">
        <div>
          <h1 className="page-title">{copy.title}</h1>
          <p className="page-subtitle">{copy.intro}</p>
        </div>
        <span className={`status-badge ${statusTone}`}>{copy.status[overview.status]}</span>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{copy.identityTitle}</h2>
          </div>
          <ShieldCheck size={16} className="muted-icon" aria-hidden="true" />
        </div>
        <div className="panel-body">
          <KycIdentity
            copy={copy}
            editable={editable}
            values={{
              fullName: user.displayName,
              dateOfBirth: toDateInputValue(user.dateOfBirth),
              nationality: user.nationality ?? "",
              countryOfResidence: user.countryOfResidence ?? ""
            }}
          />
        </div>
      </section>

      <div className="settings-columns">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{copy.uploadTitle}</h2>
              <p className="section-caption">
                {copy.identity}: {missing.identity ? "—" : "✓"} · {copy.address}:{" "}
                {missing.address ? "—" : "✓"}
              </p>
            </div>
          </div>
          <div className="panel-body">
            {editable ? <KycUpload copy={copy} /> : null}
          </div>
        </section>
        {editable && (
          <section className="panel">
            <div className="panel-body">
              <KycSubmit copy={copy} enabled={submitVerdict.ok} />
            </div>
          </section>
        )}
      </div>

      {submitted && <p className="form-success" role="status">{copy.submitted}</p>}
      {!editable && <p className="footnote">{copy.locked}</p>}

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{copy.documents}</h2>
            <p className="section-caption">
              {overview.documents.length === 0 ? copy.noDocuments : `${overview.documents.length}`}
            </p>
          </div>
          <FileText size={16} className="muted-icon" aria-hidden="true" />
        </div>
        {overview.documents.length === 0 ? (
          <p className="ledger-empty ledger-pad">{copy.noDocuments}</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">{copy.typeLabel}</th>
                  <th scope="col">{copy.fileLabel}</th>
                  <th scope="col">{copy.documents}</th>
                  <th scope="col">{copy.view}</th>
                </tr>
              </thead>
              <tbody>
                {overview.documents.map((document) => (
                  <tr key={document.id} className="data-row">
                    <td>{copy.docType[document.type]}</td>
                    <td className="cell-muted">{document.originalName}</td>
                    <td>{copy.docStatus[document.status]}</td>
                    <td>
                      <a
                        className="text-link"
                        href={`/api/kyc/documents/${document.id}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {copy.view}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{copy.history}</h2>
          </div>
          <Clock size={16} className="muted-icon" aria-hidden="true" />
        </div>
        {overview.events.length === 0 ? (
          <p className="ledger-empty ledger-pad">{copy.noHistory}</p>
        ) : (
          <ul className="detail-list">
            {overview.events.map((event) => (
              <li key={event.id}>
                <span>
                  {event.fromStatus ? `${copy.status[event.fromStatus]} → ` : ""}
                  {copy.status[event.toStatus]}
                  {event.note ? ` · ${event.note}` : ""}
                </span>
                <strong>{new Date(event.createdAt).toLocaleDateString(locale)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
