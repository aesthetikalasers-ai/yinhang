import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Users, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { AddBeneficiaryForm } from "@/components/beneficiaries/beneficiary-form";
import { removeBeneficiaryAction } from "@/lib/beneficiaries/actions";
import { coolingHoursRemaining } from "@/lib/beneficiaries/policy";
import { listBeneficiaries } from "@/lib/beneficiaries/store";
import { getSessionUser } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n";
import { beneficiaryCopyFor } from "@/lib/i18n/beneficiary-copy";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.beneficiaries") };
}

export default async function BeneficiariesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const { locale, t } = await getI18n();
  const copy = beneficiaryCopyFor(locale);
  const beneficiaries = await listBeneficiaries(user.id);

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: t("nav.overview"), href: "/client" }, { label: copy.title }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">{t("nav.accounts")} · {copy.title}</div>
          <h1 className="page-title">{copy.title}</h1>
          <p className="page-subtitle">{copy.intro}</p>
        </div>
        <Users size={18} className="muted-icon" aria-hidden="true" />
      </div>

      <div className="settings-columns">
        <section className="panel">
          <div className="panel-body">
            <AddBeneficiaryForm copy={copy} />
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{copy.listTitle}</h2>
            </div>
          </div>
          {beneficiaries.length === 0 ? (
            <p className="ledger-empty ledger-pad">{copy.empty}</p>
          ) : (
            <ul className="detail-list">
              {beneficiaries.map((beneficiary) => {
                const hours = coolingHoursRemaining(beneficiary);
                const statusLabel =
                  beneficiary.state === "READY"
                    ? copy.ready
                    : beneficiary.state === "BLOCKED"
                      ? copy.blocked
                      : `${copy.cooling} · ${hours}h`;
                return (
                  <li key={beneficiary.id}>
                    <span>
                      <strong>{beneficiary.name}</strong>
                      <small>
                        {beneficiary.clientNumber}
                        {beneficiary.bankName ? ` · ${beneficiary.bankName}` : ""}
                      </small>
                    </span>
                    <span className={`status-badge ${beneficiary.state === "READY" ? "status-active" : "status-pending"}`}>
                      {statusLabel}
                    </span>
                    <form action={removeBeneficiaryAction}>
                      <input type="hidden" name="beneficiaryId" value={beneficiary.id} />
                      <button className="row-action" type="submit">
                        <Trash2 size={13} aria-hidden="true" /> {copy.remove}
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}
