import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { ProfilePreferencesForm } from "@/components/profile/profile-preferences-form";
import {
  PreferencesPanel,
  SecurityPanel,
  SessionsPanel,
  type PreferenceRow,
  type SecurityRow,
  type SessionRow
} from "@/components/settings-panels";
import { getRequestContext } from "@/lib/audit/request-context";
import { getClientDataset } from "@/lib/client-dataset";
import { getI18n, interpolate } from "@/lib/i18n";
import { clientFor } from "@/lib/i18n/client-copy";

/** The bank's service time zone; shown readably instead of the IANA identifier. */
const TIME_ZONE = "Asia/Singapore";

const CITY_NAMES: Record<string, Record<string, string>> = {
  zh: { "Asia/Singapore": "新加坡" },
  ja: { "Asia/Singapore": "シンガポール" },
  es: { "Asia/Singapore": "Singapur" }
};

function localeTag(locale: string): string {
  return locale === "zh" ? "zh-CN" : locale === "ja" ? "ja-JP" : locale === "es" ? "es-ES" : "en-GB";
}

/** `Asia/Singapore` renders as `Singapore (GMT+8)` in the reader's language. */
function timeZoneLabel(zone: string, locale: string): string {
  let offset = "";
  try {
    const parts = new Intl.DateTimeFormat(localeTag(locale), {
      timeZone: zone,
      timeZoneName: "shortOffset"
    }).formatToParts(new Date());
    offset = parts.find((part) => part.type === "timeZoneName")?.value ?? "";
  } catch {
    offset = "";
  }
  const city = CITY_NAMES[locale]?.[zone] ?? zone.split("/").pop()?.replace(/_/g, " ") ?? zone;
  return offset ? `${city} (${offset})` : city;
}

function formatStamp(iso: string | null, locale: string): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat(localeTag(locale), {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(parsed);
}

export default async function ClientSettingsPage() {
  const [{ client }, { locale, t }] = await Promise.all([getClientDataset(), getI18n()]);
  const context = await getRequestContext();
  const copy = clientFor(locale).settings;
  const zone = timeZoneLabel(TIME_ZONE, locale);
  const signedIn = formatStamp(client.lastLoginAt, locale);

  const preferences: PreferenceRow[] = [
    { label: copy.statementDelivery, value: copy.deliveryInboxEmail, icon: "bell" },
    { label: copy.baseCurrency, value: client.baseCurrency, icon: "globe" },
    { label: copy.timezone, value: zone, icon: "globe" }
  ];

  const securityDetail = (label: string) => interpolate(copy.securityRowDetail, { label });
  const security: SecurityRow[] = [
    {
      label: copy.password,
      value: copy.passwordValue,
      action: copy.change,
      detail: securityDetail(copy.password),
      note: copy.securityRowNote
    },
    {
      label: copy.mfa,
      value: client.mfaEnabled ? copy.enabled : copy.notConfigured,
      action: copy.manage,
      detail: securityDetail(copy.mfa),
      note: copy.securityRowNote
    },
    {
      label: copy.trustedDevices,
      value: copy.trustedDevicesValue,
      action: copy.review,
      detail: copy.trustedDevicesNote,
      note: copy.securityRowNote
    },
    {
      label: copy.loginAlerts,
      value: copy.alertsEnabled,
      action: copy.configure,
      detail: securityDetail(copy.loginAlerts),
      note: copy.securityRowNote
    }
  ];

  const sessionLines = [
    { label: copy.deviceLine, value: `${context.browser} · ${context.platform}` },
    { label: copy.signedInLine, value: signedIn ?? t("shared.notAvailable") },
    ...(context.ip ? [{ label: copy.addressLine, value: context.ip }] : [])
  ];

  const sessions: SessionRow[] = [
    {
      id: "s-1",
      device: locale === "zh" ? "当前浏览器" : locale === "ja" ? "このブラウザ" : locale === "es" ? "Este navegador" : "This browser",
      lines: sessionLines,
      current: true
    }
  ];

  return (
    <AppShell area="client">
      <Breadcrumb items={[{ label: t("nav.overview"), href: "/client" }, { label: copy.title }]} />
      <div className="page-heading">
        <div>
          <div className="eyebrow">{copy.eyebrow}</div>
          <h1 className="page-title">{copy.title}</h1>
          <p className="page-subtitle">{interpolate(copy.subtitle, { clientNumber: client.clientNumber })}</p>
        </div>
        <span className="data-status">
          <span className="status-dot" />
          {copy.timezone} · {zone}
        </span>
      </div>

      <ProfilePreferencesForm
        currentLanguage={client.preferredLanguage}
        currentContact={client.preferredContact}
        copy={copy}
      />

      <div className="settings-columns">
        <PreferencesPanel
          preferences={preferences}
          heading={copy.deliveryHeading}
          caption={copy.deliveryCaption}
          footnote={copy.deliveryManageNote}
        />
        <SecurityPanel
          security={security}
          heading={copy.security}
          caption={copy.securityCaption}
        />
      </div>

      <SessionsPanel
        sessions={sessions}
        heading={copy.sessions}
        caption={copy.sessionsCaption}
        currentLabel={copy.currentDevice}
        footnote={copy.settingsFootnote}
      />
    </AppShell>
  );
}
