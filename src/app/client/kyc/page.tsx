import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, ChevronRight, Clock, FileText, ShieldCheck } from "lucide-react";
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

  const detailsComplete = Boolean(user.dateOfBirth && user.nationality && user.countryOfResidence);
  const documentsComplete = !missing.identity && !missing.address;
  const approved = overview.status === "APPROVED";
  // 1 details · 2 documents · 3 review. The current step is the first one still
  // incomplete; an approved file or a submitted one sits on the review step.
  const currentStep = approved || submitted
    ? 3
    : !detailsComplete
      ? 1
      : !documentsComplete
        ? 2
        : 3;
  const steps = [
    { label: copy.steps.identity, done: detailsComplete },
    { label: copy.steps.documents, done: documentsComplete },
    { label: copy.steps.review, done: approved || submitted }
  ];
  const stepStateLabel = (done: boolean, index: number) =>
    done ? copy.stepDone : index + 1 === currentStep ? copy.stepCurrent : copy.stepUpcoming;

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

      <ol className="kyc-steps" aria-label={copy.progressCaption}>
        {steps.map((step, index) => {
          const state = step.done ? "done" : index + 1 === currentStep ? "current" : "upcoming";
          return (
            <li key={step.label} className={`kyc-step ${state}`}>
              <span className="kyc-step-index" aria-hidden="true">
                {step.done ? <Check size={13} /> : index + 1}
              </span>
              <span className="kyc-step-copy">
                <strong>{step.label}</strong>
                <small>{stepStateLabel(step.done, index)}</small>
              </span>
            </li>
          );
        })}
      </ol>

      <section className={`panel kyc-status kyc-status-${statusTone}`}>
        <span className="kyc-status-icon" aria-hidden="true"><ShieldCheck size={18} /></span>
        <div className="kyc-status-copy">
          <strong>{copy.status[overview.status]}</strong>
          <p>{copy.statusNote[overview.status]}</p>
        </div>
        <Link className="text-link" href="/client/messages">
          {copy.supportCta} <ChevronRight size={14} aria-hidden="true" />
        </Link>
      </section>

      <div className="kyc-layout">
        <div className="kyc-main">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">{copy.identityTitle}</h2>
                <p className="section-caption">{copy.identityCaption}</p>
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

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">{copy.uploadTitle}</h2>
                <p className="section-caption kyc-upload-status">
                  <span className={missing.identity ? "is-missing" : "is-done"}>
                    {copy.identity} · {missing.identity ? copy.requirementMissing : copy.requirementDone}
                  </span>
                  <span className={missing.address ? "is-missing" : "is-done"}>
                    {copy.address} · {missing.address ? copy.requirementMissing : copy.requirementDone}
                  </span>
                </p>
              </div>
              <FileText size={16} className="muted-icon" aria-hidden="true" />
            </div>
            <div className="panel-body">
              {editable ? (
                <KycUpload copy={copy} />
              ) : (
                <p className="kyc-locked-note">{copy.locked}</p>
              )}
              {editable && (
                <div className="kyc-submit-block">
                  <KycSubmit copy={copy} enabled={submitVerdict.ok} />
                </div>
              )}
            </div>
          </section>

          {submitted && <p className="form-success" role="status">{copy.submitted}</p>}
        </div>

        <aside className="kyc-side">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">{copy.requirementsTitle}</h2>
                <p className="section-caption">{copy.requirementsCaption}</p>
              </div>
            </div>
            <ul className="kyc-requirements">
              <li className={missing.identity ? "" : "done"}>
                <span className="kyc-req-mark" aria-hidden="true">
                  {missing.identity ? null : <Check size={12} />}
                </span>
                <span className="kyc-req-copy">
                  <strong>{copy.requirementIdentity}</strong>
                  <small>{copy.requirementFormat} · {copy.requirementSize}</small>
                </span>
                <span className="kyc-req-state">
                  {missing.identity ? copy.requirementMissing : copy.requirementDone}
                </span>
              </li>
              <li className={missing.address ? "" : "done"}>
                <span className="kyc-req-mark" aria-hidden="true">
                  {missing.address ? null : <Check size={12} />}
                </span>
                <span className="kyc-req-copy">
                  <strong>{copy.requirementAddress}</strong>
                  <small>{copy.requirementFormat} · {copy.requirementSize}</small>
                </span>
                <span className="kyc-req-state">
                  {missing.address ? copy.requirementMissing : copy.requirementDone}
                </span>
              </li>
            </ul>
          </section>

          <section className="panel kyc-help">
            <h2 className="panel-title">{copy.supportTitle}</h2>
            <p>{copy.supportBody}</p>
            <Link className="primary-action" href="/client/messages">
              {copy.supportCta} <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </section>
        </aside>
      </div>

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{copy.documents}</h2>
            <p className="section-caption">{copy.documentsCaption}</p>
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
                  <th scope="col">{copy.uploadedAt}</th>
                  <th scope="col">{copy.view}</th>
                </tr>
              </thead>
              <tbody>
                {overview.documents.map((document) => (
                  <tr key={document.id} className="data-row">
                    <td>{copy.docType[document.type]}</td>
                    <td className="cell-muted" data-label={copy.fileLabel}>
                      {document.originalName}
                    </td>
                    <td data-label={copy.documents}>{copy.docStatus[document.status]}</td>
                    <td className="cell-muted" data-label={copy.uploadedAt}>
                      {new Date(document.uploadedAt).toLocaleDateString(locale)}
                    </td>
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
            <p className="section-caption">{copy.historyCaption}</p>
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
