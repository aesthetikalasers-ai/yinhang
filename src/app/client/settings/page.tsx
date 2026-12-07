import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { TimeZoneSync } from "@/components/client/time-zone-sync";
import { ProfilePreferencesForm } from "@/components/profile/profile-preferences-form";
import { ChangePasswordForm } from "@/components/auth/password-forms";
import {
  PreferencesPanel,
  SecurityPanel,
  SessionsPanel,
  type PreferenceRow,
  type SecurityRow,
  type SessionRow
} from "@/components/settings-panels";
import { describeUserAgent } from "@/lib/audit/request-context";
import { getSessionUser } from "@/lib/auth/user";
import { readSession } from "@/lib/auth/session";
import { hashTokenId, listActiveSessions } from "@/lib/auth/session-store";
import { revokeSessionAction } from "@/lib/auth/session-actions";
import { getClientDataset } from "@/lib/client-dataset";
import { getI18n, interpolate } from "@/lib/i18n";
import { clientFor } from "@/lib/i18n/client-copy";
import { passwordCopyFor } from "@/lib/i18n/password-copy";
import { mfaCopyFor } from "@/lib/i18n/mfa-copy";

/** The reader's own time zone, recorded by TimeZoneSync; UTC until that lands. */
const TIME_ZONE_COOKIE = "pb_tz";
const FALLBACK_ZONE = "UTC";

function resolveZone(value: string | undefined): string {
  if (!value) return FALLBACK_ZONE;
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  try {
    // Throws on an unknown identifier, which is exactly the guard we want.
    new Intl.DateTimeFormat("en-GB", { timeZone: decoded }).format(new Date());
    return decoded;
  } catch {
    return FALLBACK_ZONE;
  }
}

function localeTag(locale: string): string {
  return locale === "zh" ? "zh-CN" : locale === "ja" ? "ja-JP" : locale === "es" ? "es-ES" : "en-GB";
}

/**
 * `Asia/Shanghai` renders as "China Standard Time (GMT+8)" in English and
 * "中国标准时间 (GMT+8)" in Chinese. The name comes from Intl rather than a
 * hand-written city map so the label can never appear in the wrong language.
 */
function timeZoneLabel(zone: string, locale: string): string {
  try {
    const name = new Intl.DateTimeFormat(localeTag(locale), {
      timeZone: zone,
      timeZoneName: "long"
    })
      .formatToParts(new Date())
      .find((part) => part.type === "timeZoneName")?.value;
    const offset = new Intl.DateTimeFormat(localeTag(locale), {
      timeZone: zone,
      timeZoneName: "shortOffset"
    })
      .formatToParts(new Date())
      .find((part) => part.type === "timeZoneName")?.value;
    if (name && offset) return `${name} (${offset})`;
    return name ?? offset ?? zone;
  } catch {
    return zone;
  }
}

function formatStamp(iso: string | null, locale: string, zone: string): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat(localeTag(locale), {
    timeZone: zone,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(parsed);
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.settings") };
}

export default async function ClientSettingsPage() {
  const [{ client }, { locale, t }] = await Promise.all([getClientDataset(), getI18n()]);
  const [user, current] = await Promise.all([getSessionUser(), readSession()]);
  const copy = clientFor(locale).settings;
  const passwordCopy = passwordCopyFor(locale);
  const mfaCopy = mfaCopyFor(locale);
  // The dataset already resolves the enrolled factor; no second query here.
  const mfaActive = client.mfaEnabled;
  const zone = resolveZone((await cookies()).get(TIME_ZONE_COOKIE)?.value);
  const zoneLabel = timeZoneLabel(zone, locale);

  const preferences: PreferenceRow[] = [
    { label: copy.statementDelivery, value: copy.deliveryInboxEmail, icon: "bell" },
    { label: copy.baseCurrency, value: client.baseCurrency, icon: "globe" },
    { label: copy.timezone, value: zoneLabel, icon: "globe" }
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

  const currentDeviceLabel =
    locale === "zh" ? "当前浏览器" : locale === "ja" ? "このブラウザ" : locale === "es" ? "Este navegador" : "This browser";
  const currentHash = current ? hashTokenId(current.jti) : null;
  const activeSessions = user ? await listActiveSessions(user.id, "client") : [];

  const sessions: SessionRow[] = activeSessions.map((record) => {
    const { browser, platform } = describeUserAgent(record.userAgent ?? "");
    // The detector returns English placeholders when the user agent is absent
    // (a headless client, a stripped header). Translate those two fallbacks so a
    // Chinese session list never reads "Browser · Unknown".
    const browserLabel = browser === "Browser" ? copy.unknownBrowser : browser;
    const platformLabel = platform === "Unknown" ? copy.unknownPlatform : platform;
    const isCurrent = Boolean(currentHash && record.jtiHash === currentHash);
    return {
      id: record.id,
      device: isCurrent ? currentDeviceLabel : `${browserLabel} · ${platformLabel}`,
      lines: [
        { label: copy.deviceLine, value: `${browserLabel} · ${platformLabel}` },
        {
          label: copy.signedInLine,
          value: formatStamp(record.createdAt, locale, zone) ?? t("shared.notAvailable")
        }
      ],
      current: isCurrent
    };
  });

  return (
    <AppShell area="client">
      <TimeZoneSync />
      <Breadcrumb items={[{ label: t("nav.overview"), href: "/client" }, { label: copy.title }]} />
      <div className="page-heading">
        <div>
          <h1 className="page-title">{copy.title}</h1>
          <p className="page-subtitle">{interpolate(copy.subtitle, { clientNumber: client.clientNumber })}</p>
        </div>
        <span className="data-status">
          <span className="status-dot" />
          {copy.timezone} · {zoneLabel}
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

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="display-h3">{passwordCopy.change.title}</h2>
            <p className="caption">{passwordCopy.change.intro}</p>
          </div>
        </div>
        <div className="panel-body">
          <ChangePasswordForm copy={passwordCopy} />
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="display-h3">{mfaCopy.title}</h2>
            <p className="caption">{mfaActive ? mfaCopy.enabled : mfaCopy.disabled}</p>
          </div>
        </div>
        <div className="panel-body">
          <Link className="row-action" href="/client/settings/mfa">
            {mfaActive ? mfaCopy.manage : mfaCopy.enable}
          </Link>
        </div>
      </section>

      <SessionsPanel
        sessions={sessions}
        heading={copy.sessions}
        caption={copy.sessionsCaption}
        currentLabel={copy.currentDevice}
        signOutLabel={copy.signOut}
        signOutAction={revokeSessionAction}
        footnote={copy.settingsFootnote}
      />
    </AppShell>
  );
}
