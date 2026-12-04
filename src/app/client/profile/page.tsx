import type { Metadata } from "next";
import Link from "next/link";
import { Mail, ShieldCheck, UserRound, Users } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { ProfileChangeRequest } from "@/components/profile/profile-change-request";
import { getClientDataset } from "@/lib/client-dataset";
import { getI18n, interpolate } from "@/lib/i18n";
import { profileFor, translateProfileValue } from "@/lib/i18n/profile-copy";
import { relationshipLabel } from "@/lib/i18n/relationship-label";
import { maskField } from "@/lib/mask";
import { isMissingValue, ruleFor } from "@/lib/profile/policy";

const SECTION_ICONS = {
  Identity: UserRound,
  Contact: Mail,
  Compliance: ShieldCheck,
  Relationship: Users
} as const;

/** Top-to-bottom: who I am, how to reach me, am I verified, who serves me. */
const SECTION_ORDER = ["Identity", "Contact", "Compliance", "Relationship"] as const;

/** Delivery/contact preferences belong to Settings, not the profile record. */
const PREFERENCE_ROWS = new Set(["Preferred language", "Preferred contact"]);

/**
 * Risk profile is not shown on this page: it is an internal relationship
 * attribute rather than client-supplied record data. The dedicated support
 * agent, by contrast, is the client's named contact and is shown.
 */
const HIDDEN_ROWS = new Set(["Risk profile"]);

const KYC_LABELS: Record<string, string> = {
  not_started: "Not started",
  pending: "Pending review",
  verified: "Verified",
  rejected: "Rejected"
};

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.profile") };
}

export default async function ClientProfilePage() {
  const [{ profileSections, client }, { locale, t }] = await Promise.all([getClientDataset(), getI18n()]);
  const copy = profileFor(locale);
  const relationship = relationshipLabel(client.relationshipSince, locale);
  const kycLabel = translateProfileValue(KYC_LABELS[client.kycStatus] ?? "Not started", copy);

  const sections = SECTION_ORDER.map((title) => profileSections.find((section) => section.title === title))
    .filter((section): section is { title: string; rows: string[][] } => Boolean(section))
    .map((section) => ({
      title: section.title,
      rows: section.rows.filter(([label]) => !PREFERENCE_ROWS.has(label) && !HIDDEN_ROWS.has(label))
    }));

  const missingFields = sections
    .flatMap((section) => section.rows)
    .filter(([label, value]) => ruleFor(label).policy !== "readOnly" && isMissingValue(maskField(label, value)));

  // Onboarding follows the bank's own sequence: verify, assess, complete, assign.
  const steps: { title: string; body: string; cta: string; href: string }[] = [];
  if (client.kycStatus !== "verified") {
    steps.push({
      title: copy.onboarding.kycTitle,
      body: copy.onboarding.kycBody,
      cta: copy.onboarding.kycCta,
      href: "/client/messages"
    });
  }
  if (missingFields.length > 0) {
    steps.push({
      title: copy.onboarding.detailsTitle,
      body: copy.onboarding.detailsBody,
      cta: copy.onboarding.detailsCta,
      href: "#profile-sections"
    });
  }

  return (
    <AppShell area="client">
      <Breadcrumb
        items={[{ label: t("nav.overview"), href: "/client" }, { label: copy.title }]}
      />
      <div className="page-heading">
        <div>
          <h1 className="page-title">{copy.title}</h1>
          <p className="page-subtitle">{interpolate(copy.subtitle, { clientNumber: client.clientNumber })}</p>
        </div>
        <span className="data-status">
          <span className="status-dot" />
          {interpolate(copy.clientSince, { date: relationship })}
        </span>
      </div>

      {/* One summary line: who you are and the three facts that matter. */}
      <section className="panel profile-summary">
        <div className="profile-summary-identity">
          <span className="profile-avatar">{client.initials}</span>
          <div>
            <strong>{client.displayName}</strong>
            <span>{translateProfileValue(client.segment, copy)} · {client.clientNumber}</span>
          </div>
        </div>
        <dl className="profile-summary-facts">
          <div>
            <dt>{copy.tags.kyc}</dt>
            <dd className={client.kycStatus === "verified" ? "is-ok" : "is-pending"}>{kycLabel}</dd>
          </div>
        </dl>
      </section>

      {/* Outstanding actions collapse into a single quiet line. */}
      {steps.length > 0 && (
        <p className="profile-todo">
          <ShieldCheck size={13} aria-hidden="true" />
          <span>
            {interpolate(copy.pendingSteps, { count: steps.length })}
            {steps.map((step, index) => (
              <span key={step.title}>
                {index > 0 && copy.pendingSeparator}
                {step.href.startsWith("#") ? (
                  <a href={step.href}>{step.title}</a>
                ) : (
                  <Link href={step.href}>{step.title}</Link>
                )}
              </span>
            ))}
          </span>
        </p>
      )}

      <section className="panel profile-record">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{copy.recordTitle}</h2>
            <p className="section-caption">{copy.policyNote}</p>
          </div>
        </div>

        <div className="profile-record-body">
          {sections.map((section) => {
            const Icon = SECTION_ICONS[section.title as keyof typeof SECTION_ICONS] ?? UserRound;
            return (
              <div key={section.title} className="profile-group">
                <h3 className="profile-group-title">
                  <Icon size={13} aria-hidden="true" />
                  {copy.sections[section.title] ?? section.title}
                </h3>
                <dl className="profile-record-list">
                  {section.rows.map(([label, rawValue]) => {
                    const rule = ruleFor(label);
                    const masked = maskField(label, rawValue);
                    const missing = isMissingValue(masked);
                    const unassignedSupportAgent = label === "Support agent" && !client.supportAgentAssigned;
                    const display =
                      label === "Relationship since"
                        ? relationship
                        : unassignedSupportAgent
                          ? copy.values["Pending assignment"]
                          : label === "Source of funds" && client.kycStatus === "not_started"
                            ? copy.values["To be provided"]
                            : missing
                              ? copy.values["Not provided"]
                              : translateProfileValue(masked, copy);
                    const fieldLabel = copy.fieldLabels[label] ?? label;
                    return (
                      <div key={label} className="profile-record-row">
                        <dt>{fieldLabel}</dt>
                        <dd>
                          <span className={missing && !unassignedSupportAgent ? "profile-missing" : undefined}>
                            {display}
                          </span>
                          {rule.policy === "readOnly" && (
                            <span className="profile-policy">{copy.actions.readOnly}</span>
                          )}
                          {label === "Support agent" && (
                            <Link className="profile-inline-link" href="/client/messages">
                              {copy.onboarding.supportAgentCta}
                            </Link>
                          )}
                          {rule.policy === "selfService" && (
                            <Link className="profile-inline-link" href="/client/settings">
                              {copy.actions.managePreferences}
                            </Link>
                          )}
                          {rule.policy === "changeRequest" && !unassignedSupportAgent && (
                            <ProfileChangeRequest
                              fieldLabel={fieldLabel}
                              currentValue={display}
                              clientName={client.displayName}
                              clientNumber={client.clientNumber}
                              copy={copy}
                              mode={missing ? "complete" : "change"}
                            />
                          )}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
