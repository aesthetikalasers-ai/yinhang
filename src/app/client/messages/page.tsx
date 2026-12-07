import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { ClientSupportChat } from "@/components/support/client-support-chat";
import { getClientDataset } from "@/lib/client-dataset";
import { getSessionUser } from "@/lib/auth/user";
import { getI18n, interpolate } from "@/lib/i18n";
import { supportFor } from "@/lib/i18n/support-copy";
import { listMessages, markSupportRead, withSignedUrls } from "@/lib/support/store";

/**
 * The desk operates on New York time. A fixed offset would be wrong for half the
 * year, so the label carries the offset in force today ("GMT-4" in summer,
 * "GMT-5" in winter) and falls back to the zone's shorthand if Intl refuses.
 */
const DESK_TIME_ZONE = "America/New_York";

function deskOffset(): string {
  try {
    const name = new Intl.DateTimeFormat("en-GB", {
      timeZone: DESK_TIME_ZONE,
      timeZoneName: "shortOffset"
    })
      .formatToParts(new Date())
      .find((part) => part.type === "timeZoneName")?.value;
    return name ?? "ET";
  } catch {
    return "ET";
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.messages") };
}

export default async function ClientMessagesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");

  await markSupportRead(user.id, "client");
  const [{ client }, { locale, t }, messages] = await Promise.all([
    getClientDataset(),
    getI18n(),
    listMessages(user.id)
  ]);
  const history = await withSignedUrls(messages);
  const copy = supportFor(locale);

  return (
    <AppShell area="client">
      <Breadcrumb
        items={[
          { label: t("nav.overview"), href: "/client" },
          { label: t("nav.messages") }
        ]}
      />

      <div className="support-layout">
        <ClientSupportChat
          initialMessages={history}
          clientName={client.displayName}
          clientNumber={client.clientNumber}
          supportAgent={client.supportAgentAssigned ? client.supportAgent : null}
          supportAgentInitials={client.supportAgentInitials}
          contextPath="/client/messages"
          contextLabel={copy.title}
          locale={locale}
          copy={copy}
          attachmentsEnabled
        />

        <aside className="support-side">
          <section className="panel support-side-card">
            <h2 className="display-h3">{copy.sideTitle}</h2>
            <div className="support-side-agent">
              <span className="avatar support-avatar" aria-hidden="true">
                {client.supportAgentAssigned ? client.supportAgentInitials : "CS"}
              </span>
              <div>
                <strong>
                  {client.supportAgentAssigned ? client.supportAgent : copy.assignedPending}
                </strong>
                <small>
                  {copy.assignedLabel} · {client.clientNumber}
                </small>
              </div>
            </div>
            <dl className="support-side-list">
              <div>
                <dt>{copy.slaLabel}</dt>
                <dd>{copy.slaValue}</dd>
              </div>
              <div>
                <dt>{copy.hoursLabel}</dt>
                <dd>{interpolate(copy.hoursValue, { offset: deskOffset() })}</dd>
              </div>
              <div>
                <dt>{copy.secureLabel}</dt>
                <dd>{copy.secureValue}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </AppShell>
  );
}
