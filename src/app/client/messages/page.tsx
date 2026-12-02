import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { MessageCenter } from "@/components/message-center";
import { getClientDataset } from "@/lib/client-dataset";

export default async function ClientMessagesPage() {
  const { messageThreads, messageBodies, client } = await getClientDataset();

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: "Client portal", href: "/client" }, { label: "Messages" }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">Client portal · Messages</div>
          <h1 className="page-title">Messages</h1>
          <p className="page-subtitle">
            Secure correspondence with{" "}
            {client.advisor === "Not assigned" ? "your relationship team" : `${client.advisor}, your relationship manager`}.
          </p>
        </div>
        <span className="data-status"><span className="status-dot" /> Secure channel</span>
      </div>

      <MessageCenter
        threads={messageThreads}
        bodies={messageBodies}
        clientName={client.displayName}
        clientInitials={client.initials}
        businessDate={client.valuationDate}
      />
    </AppShell>
  );
}
