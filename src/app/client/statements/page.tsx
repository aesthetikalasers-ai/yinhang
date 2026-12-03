import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FileText } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { GenerateStatementForm } from "@/components/statements/statement-form";
import { getSessionUser } from "@/lib/auth/user";
import { isDatabaseConfigured } from "@/lib/db";
import { getI18n } from "@/lib/i18n";
import { statementCopyFor } from "@/lib/i18n/statement-copy";
import { listStatements, type StatementRow } from "@/lib/statements/store";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.statements") };
}

export default async function StatementsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const { locale, t } = await getI18n();
  const copy = statementCopyFor(locale);

  let statements: StatementRow[] = [];
  if (isDatabaseConfigured()) {
    statements = await listStatements(user.id).catch(() => []);
  }

  const now = new Date();
  const previousMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const maxMonth = previousMonth.toISOString().slice(0, 7);

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: t("nav.overview"), href: "/client" }, { label: copy.title }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">{t("nav.accounts")} · {copy.title}</div>
          <h1 className="page-title">{copy.title}</h1>
          <p className="page-subtitle">{copy.intro}</p>
        </div>
        <FileText size={18} className="muted-icon" aria-hidden="true" />
      </div>

      <div className="settings-columns">
        <section className="panel">
          <div className="panel-body">
            <GenerateStatementForm copy={copy} maxMonth={maxMonth} />
          </div>
        </section>

        <section className="panel table-panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{copy.listTitle}</h2>
              <p className="section-caption">{copy.intro}</p>
            </div>
          </div>
          {statements.length === 0 ? (
            <p className="ledger-empty ledger-pad">{copy.empty}</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">{copy.period}</th>
                    <th scope="col">{copy.entries}</th>
                    <th scope="col">{copy.download}</th>
                  </tr>
                </thead>
                <tbody>
                  {statements.map((statement) => (
                    <tr key={statement.id} className="data-row">
                      <td>{statement.periodStart} – {statement.periodEnd}</td>
                      <td>{statement.entryCount}</td>
                      <td>
                        <a className="text-link" href={`/api/statements/${statement.id}`}>
                          {copy.download}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}