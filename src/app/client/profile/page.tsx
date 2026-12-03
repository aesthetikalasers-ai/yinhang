import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, Mail, Phone, ShieldCheck, UserRound, Users } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { ProfileChangeRequest } from "@/components/profile/profile-change-request";
import { getClientDataset } from "@/lib/client-dataset";
import { getI18n, interpolate } from "@/lib/i18n";
import { profileFor, translateProfileValue } from "@/lib/i18n/profile-copy";
import { maskEmail, maskField, maskPhone } from "@/lib/mask";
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

const KYC_LABELS: Record<string, string> = {
  not_started: "Not started",
  pending: "Pending review",
  verified: "Verified",
  rejected: "Rejected"
};

function relationshipLabel(value: string, locale: string): string {
  const parsed = new Date(`1 ${value}`);
  if (Number.isNaN(parsed.getTime())) return value;
  const tag = locale === "zh" ? "zh-CN" : locale === "ja" ? "ja-JP" : locale === "es" ? "es-ES" : "en-GB";
  return new Intl.DateTimeFormat(tag, { year: "numeric", month: "long" }).format(parsed);
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.profile") };
}

export default async function ClientProfilePage() {
  const [{ profileSections, client }, { locale }] = await Promise.all([getClientDataset(), getI18n()]);
  const copy = profileFor(locale);
  const relationship = relationshipLabel(client.relationshipSince, locale);
  const missingText = copy.values["Not provided"];
  const kycLabel = translateProfileValue(KYC_LABELS[client.kycStatus] ?? "Not started", copy);
  const riskLabel = client.riskAssessed ? translateProfileValue(client.riskProfile, copy) : copy.values["Not assessed"];
  const advisorLabel = client.advisorAssigned ? client.advisor : copy.values["Pending assignment"];
  const emailDisplay = client.email ? maskEmail(client.email) : missingText;
  const phoneDisplay = client.mobile ? maskPhone(client.mobile) : missingText;

  const sections = SECTION_ORDER.map((title) => profileSections.find((section) => section.title === title))
    .filter((section): section is { title: string; rows: string[][] } => Boolean(section))
    .map((section) => ({
      title: section.title,
      rows: section.rows.filter(([label]) => !PREFERENCE_ROWS.has(label))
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
  if (!client.riskAssessed) {
    steps.push({
      title: copy.onboarding.riskTitle,
      body: copy.onboarding.riskBody,
      cta: copy.onboarding.riskCta,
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
  if (!client.advisorAssigned) {
    steps.push({
      title: copy.onboarding.advisorTitle,
      body: copy.onboarding.advisorBody,
      cta: copy.onboarding.advisorCta,
      href: "/client/messages"
    });
  }

  return (
    <AppShell area="client">
      <Breadcrumb
        items={[{ label: locale === "zh" ? "总览" : "Client portal", href: "/client" }, { label: copy.title }]}
      />
      <div className="page-heading">
        <div>
          <div className="eyebrow">{copy.eyebrow}</div>
          <h1 className="page-title">{copy.title}</h1>
          <p className="page-subtitle">{interpolate(copy.subtitle, { clientNumber: client.clientNumber })}</p>
        </div>
        <span className="data-status">
          <span className="status-dot" />
          {interpolate(copy.clientSince, { date: relationship })}
        </span>
      </div>

      <section className="panel profile-hero">
        <span className="profile-avatar">{client.initials}</span>
        <div className="profile-identity">
          <h2>{client.displayName}</h2>
          <p>{translateProfileValue(client.segment, copy)} · {client.clientNumber}</p>
          <div className="profile-tags">
            <span className={`profile-tag ${client.kycStatus === "verified" ? "ok" : "waiting"}`}>
              <span className="profile-tag-key">{copy.tags.kyc}</span>· {kycLabel}
            </span>
            <span className={`profile-tag ${client.riskAssessed ? "ok" : "waiting"}`}>
              <span className="profile-tag-key">{copy.tags.risk}</span>· {riskLabel}
            </span>
            <span className={`profile-tag ${client.advisorAssigned ? "ok" : "waiting"}`}>
              <span className="profile-tag-key">{copy.tags.advisor}</span>· {advisorLabel}
            </span>
            {client.accountsFrozen && (
              <span className="profile-tag waiting">
                {copy.tags.accountsRestricted} · {copy.values.Restricted}
              </span>
            )}
            {client.tradingFrozen && (
              <span className="profile-tag waiting">
                {copy.tags.tradingRestricted} · {copy.values.Restricted}
              </span>
            )}
          </div>
        </div>
        <ul className="profile-quick">
          <li><Mail size={13} /><span>{emailDisplay}</span></li>
          <li><Phone size={13} /><span>{phoneDisplay}</span></li>
          <li><CalendarClock size={13} /><span>{interpolate(copy.clientSince, { date: relationship })}</span></li>
        </ul>
      </section>

      {steps.length > 0 && (
        <section className="panel profile-onboarding" aria-labelledby="profile-onboarding-title">
          <div className="profile-onboarding-head">
            <span className="profile-status-icon"><ShieldCheck size={15} aria-hidden="true" /></span>
            <div>
              <h2 id="profile-onboarding-title">{copy.onboarding.title}</h2>
              <p>{copy.onboarding.body}</p>
            </div>
          </div>
          <ol className="profile-steps">
            {steps.map((step, index) => (
              <li key={step.title} className="profile-step">
                <span className="profile-step-index" aria-hidden="true">{index + 1}</span>
                <div className="profile-step-body">
                  <strong>{step.title}</strong>
                  <span>{step.body}</span>
                </div>
                {step.href.startsWith("#") ? (
                  <a className="text-link" href={step.href}>{step.cta}</a>
                ) : (
                  <Link className="text-link" href={step.href}>{step.cta}</Link>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <p className="profile-policy-note">{copy.policyNote}</p>

      <div className="profile-grid" id="profile-sections">
        {sections.map((section) => {
          const Icon = SECTION_ICONS[section.title as keyof typeof SECTION_ICONS] ?? UserRound;
          return (
            <section key={section.title} className="panel profile-standalone-card">
              <div className="profile-card-heading">
                <span className="summary-icon"><Icon size={15} /></span>
                <div>
                  <h2>{copy.sections[section.title] ?? section.title}</h2>
                  <p>{copy.sectionNotes[section.title] ?? ""}</p>
                </div>
              </div>
              <dl>
                {section.rows.map(([label, rawValue]) => {
                  const rule = ruleFor(label);
                  const masked = maskField(label, rawValue);
                  const missing = isMissingValue(masked);
                  const unassignedAdvisor = label === "Advisor" && !client.advisorAssigned;
                  const display =
                    label === "Relationship since"
                      ? relationship
                      : unassignedAdvisor
                        ? copy.values["Pending assignment"]
                        : label === "Source of funds" && client.kycStatus === "not_started"
                          ? copy.values["To be provided"]
                          : missing
                            ? copy.values["Not provided"]
                            : translateProfileValue(masked, copy);
                  const fieldLabel = copy.fieldLabels[label] ?? label;
                  return (
                    <div key={label} className="profile-field-row">
                      <dt>{fieldLabel}</dt>
                      <dd>
                        <span className={missing && !unassignedAdvisor ? "profile-missing" : undefined}>{display}</span>
                        {rule.policy === "readOnly" && (
                          <span className="profile-policy policy-readOnly">{copy.actions.readOnly}</span>
                        )}
                        {rule.policy === "selfService" && (
                          <Link className="profile-field-action" href="/client/settings">
                            {copy.actions.managePreferences}
                          </Link>
                        )}
                        {rule.policy === "changeRequest" && !unassignedAdvisor && (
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
            </section>
          );
        })}
      </div>

      <section className="panel module-info-card profile-data-note">
        <span className="info-card-icon"><ShieldCheck size={17} /></span>
        <div>
          <h3>{copy.dataNoteTitle}</h3>
          <p>{copy.dataNoteBody}</p>
        </div>
      </section>
    </AppShell>
  );
}
