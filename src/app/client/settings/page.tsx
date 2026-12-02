import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import {
  PreferencesPanel,
  SecurityPanel,
  SessionsPanel,
  type PreferenceRow,
  type SecurityRow,
  type SessionRow
} from "@/components/settings-panels";
import { getClientDataset } from "@/lib/client-dataset";

export default async function ClientSettingsPage() {
  const { client } = await getClientDataset();

  const preferences: PreferenceRow[] = [
    { label: "Statement delivery", value: "Portal inbox and email", icon: "bell" },
    { label: "Language", value: "English (UK)", icon: "globe" },
    { label: "Base currency", value: "USD", icon: "globe" },
    { label: "Time zone", value: "Asia/Singapore", icon: "globe" }
  ];

  const security: SecurityRow[] = [
    { label: "Password", value: "Last changed on registration", action: "Change" },
    { label: "Multi-factor authentication", value: "Not configured", action: "Manage" },
    { label: "Trusted devices", value: "1 registered device", action: "Review" },
    { label: "Login alerts", value: "Enabled for new devices", action: "Configure" }
  ];

  const sessions: SessionRow[] = [
    {
      id: "s-1",
      device: "This browser",
      detail: `Current session · ${client.lastLogin}`,
      current: true
    }
  ];

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: "Client portal", href: "/client" }, { label: "Settings" }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">Client portal · Settings</div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Delivery preferences and account security for {client.clientNumber}.</p>
        </div>
        <span className="data-status"><span className="status-dot" /> MFA enabled</span>
      </div>

      <div className="settings-columns">
        <PreferencesPanel preferences={preferences} />
        <SecurityPanel security={security} />
      </div>

      <SessionsPanel sessions={sessions} />
    </AppShell>
  );
}
