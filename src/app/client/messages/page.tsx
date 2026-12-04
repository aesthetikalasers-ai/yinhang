import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { ClientSupportChat } from "@/components/support/client-support-chat";
import { getClientDataset } from "@/lib/client-dataset";
import { getSessionUser } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n";
import { supportFor } from "@/lib/i18n/support-copy";
import { listMessages, markSupportRead, withSignedUrls } from "@/lib/support/store";
import { isStorageConfigured } from "@/lib/support/storage";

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
      <div className="page-heading">
        <div>
          <h1 className="page-title">{copy.title}</h1>
          <p className="page-subtitle">{copy.subtitle}</p>
        </div>
      </div>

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
        attachmentsEnabled={isStorageConfigured()}
      />
    </AppShell>
  );
}
