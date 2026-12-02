import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { getClientDataset } from "@/lib/client-dataset";
import { maskEmail, maskField, maskPhone } from "@/lib/mask";
import { UserRound, Mail, Phone, ShieldCheck, CalendarClock, Globe } from "lucide-react";

export default async function ClientProfilePage() {
  const { profileSections, client } = await getClientDataset();
  const kycStatus =
    profileSections
      .find((section) => section.title === "Compliance")
      ?.rows.find((row) => row[0] === "KYC status")?.[1] ?? "Not started";
  const kycVerified = kycStatus.toLowerCase() === "verified";

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: "Client portal", href: "/client" }, { label: "Profile" }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">Client portal · Profile</div>
          <h1 className="page-title">Profile</h1>
          <p className="page-subtitle">Identity, contact and relationship details held for {client.clientNumber}.</p>
        </div>
        <span className="data-status"><span className="status-dot" /> Client since {client.relationshipSince}</span>
      </div>

      <section className="panel profile-hero">
        <span className="profile-avatar">{client.initials}</span>
        <div className="profile-identity">
          <h2>{client.displayName}</h2>
          <p>{client.segment} · {client.clientNumber}</p>
          <div className="profile-tags">
            <span className={`status-badge ${kycVerified ? "status-active" : "status-pending"}`}>KYC {kycStatus.toLowerCase()}</span>
            <span className="status-badge status-pending">MFA not configured</span>
            <span className="status-badge status-inactive">{client.riskProfile}</span>
          </div>
        </div>
        <ul className="profile-quick">
          <li><Mail size={13} /><span>{maskEmail(client.email)}</span></li>
          <li><Phone size={13} /><span>{maskPhone(client.mobile)}</span></li>
          <li><Globe size={13} /><span>Preferred language · English</span></li>
          <li><CalendarClock size={13} /><span>Client since {client.relationshipSince}</span></li>
        </ul>
      </section>

      <div className="profile-grid">
        {profileSections.map((section) => (
          <section key={section.title} className="panel profile-standalone-card">
            <div className="profile-card-heading">
              <span className="summary-icon"><UserRound size={15} /></span>
              <div>
                <h2>{section.title}</h2>
                <p>Maintained by your relationship team</p>
              </div>
            </div>
            <dl>
              {section.rows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{maskField(label, value)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <section className="panel module-info-card">
        <span className="info-card-icon"><ShieldCheck size={17} /></span>
        <div>
          <h3>Personal data handling</h3>
          <p>Identity documents and contact details are held in the encrypted document archive. Changes to statutory identity data require verification by your relationship manager.</p>
        </div>
      </section>
    </AppShell>
  );
}
