import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import QRCode from "qrcode";
import { ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Breadcrumb } from "@/components/breadcrumb";
import { ConfirmTotpForm, DisableTotpForm } from "@/components/auth/mfa-forms";
import { getSessionUser } from "@/lib/auth/user";
import { beginTotpEnrollment } from "@/lib/auth/mfa-actions";
import { otpauthUri } from "@/lib/auth/totp";
import { isDatabaseConfigured } from "@/lib/db";
import { getI18n } from "@/lib/i18n";
import { mfaCopyFor } from "@/lib/i18n/mfa-copy";
import { countUnusedRecoveryCodes, getActiveMfa, getPendingMfa } from "@/lib/mfa/store";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.settings") };
}

export default async function MfaSettingsPage({
  searchParams
}: {
  searchParams: Promise<{ setup?: string; error?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const { locale, t } = await getI18n();
  const copy = mfaCopyFor(locale);
  const params = await searchParams;
  const database = isDatabaseConfigured();

  const active = database ? await getActiveMfa(user.id).catch(() => null) : null;
  const pending =
    database && params.setup ? await getPendingMfa(user.id, params.setup).catch(() => null) : null;
  const remaining = active ? await countUnusedRecoveryCodes(user.id).catch(() => 0) : 0;

  const uri = pending ? otpauthUri({ secret: pending.secret, account: user.email }) : null;
  const qr = uri ? await QRCode.toDataURL(uri, { margin: 1, width: 220 }) : null;
  const errorText = params.error
    ? (copy.errors as Record<string, string>)[params.error] ?? copy.errors.generic
    : null;

  return (
    <AppShell area="client">
      <Breadcrumb
        items={[
          { label: t("nav.overview"), href: "/client" },
          { label: t("nav.settings"), href: "/client/settings" },
          { label: copy.title }
        ]}
      />

      <div className="page-heading">
        <div>
          <div className="eyebrow">{t("nav.settings")}</div>
          <h1 className="page-title">{copy.title}</h1>
          <p className="page-subtitle">{copy.intro}</p>
        </div>
        <ShieldCheck size={18} className="muted-icon" aria-hidden="true" />
      </div>

      {errorText && <p className="form-error" role="alert">{errorText}</p>}

      {!database && <p className="ledger-empty ledger-pad">{copy.unavailable}</p>}

      {database && pending && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{copy.setupTitle}</h2>
              <p className="section-caption">{copy.setupIntro}</p>
            </div>
          </div>
          <div className="panel-body mfa-setup">
            {qr && (
              /* A data URL generated per request: next/image cannot optimise it. */
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt="" width={220} height={220} className="mfa-qr" />
            )}
            <div>
              <p>{copy.scan}</p>
              <p className="section-caption">{copy.manualKey}</p>
              <p><code className="mfa-secret">{pending.secret}</code></p>
              <ConfirmTotpForm copy={copy} methodId={pending.id} />
            </div>
          </div>
        </section>
      )}

      {database && !pending && active && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{copy.title}</h2>
              <p className="section-caption">{copy.enabled}</p>
            </div>
          </div>
          <div className="panel-body">
            <p className="section-caption">
              {copy.recoveryRemaining} <strong>{remaining}</strong>
            </p>
            <h3 className="ledger-form-title">{copy.disableTitle}</h3>
            <p className="section-caption">{copy.disableIntro}</p>
            <DisableTotpForm copy={copy} />
          </div>
        </section>
      )}

      {database && !pending && !active && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{copy.title}</h2>
              <p className="section-caption">{copy.disabled}</p>
            </div>
          </div>
          <div className="panel-body">
            <p className="section-caption">{copy.setupIntro}</p>
            <form action={beginTotpEnrollment}>
              <button className="primary-action" type="submit">{copy.enable}</button>
            </form>
          </div>
        </section>
      )}

      <p className="settings-footnote">
        <Link href="/client/settings">{copy.back}</Link>
      </p>
    </AppShell>
  );
}