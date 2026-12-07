"use client";

import { useEffect, useRef } from "react";
import { ShieldAlert } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import { BrandLogo } from "@/components/brand-logo";
import type { Locale } from "@/lib/i18n/messages/en";

export type FrozenDialogLabels = {
  title: string;
  lead: string;
  reason: string;
  noReason: string;
  clientNumber: string;
  frozenOn: string;
  help: string;
  signOut: string;
};

/**
 * Blocking page shown instead of the whole client workspace once an operator
 * freezes the account. The reason text is entered by the operator and rendered
 * verbatim.
 *
 * It replaces the workspace rather than covering it, so there is no background
 * to trap focus against; the card still takes focus on mount so a screen reader
 * announces it before the sign-out button.
 */
export function FrozenDialog({
  reason,
  clientNumber,
  frozenAt,
  locale = "en",
  labels
}: {
  reason: string | null;
  clientNumber: string;
  frozenAt: string | null;
  locale?: Locale;
  labels: FrozenDialogLabels;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.focus();
  }, []);

  const tag =
    locale === "zh" ? "zh-CN" : locale === "ja" ? "ja-JP" : locale === "es" ? "es-ES" : "en-GB";
  const frozenOn = frozenAt
    ? new Date(frozenAt).toLocaleDateString(tag, {
        day: "2-digit",
        month: "short",
        year: "numeric"
      })
    : null;

  return (
    <div className="frozen-overlay">
      <div
        ref={cardRef}
        className="frozen-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="frozen-title"
        aria-describedby="frozen-reason"
        tabIndex={-1}
      >
        <div className="frozen-status">
          <ShieldAlert size={16} aria-hidden="true" />
          <span id="frozen-title">{labels.title}</span>
        </div>
        <div className="frozen-body">
          <div className="frozen-brand">
            <BrandLogo height={32} />
          </div>
          <p className="frozen-lead">
            {labels.lead}
          </p>
          <div className="frozen-reason" id="frozen-reason">
            <span className="frozen-reason-label">{labels.reason}</span>
            <p>{reason?.trim() ? reason : labels.noReason}</p>
          </div>
          <dl className="frozen-meta">
            <div><dt>{labels.clientNumber}</dt><dd>{clientNumber}</dd></div>
            {frozenOn && <div><dt>{labels.frozenOn}</dt><dd>{frozenOn}</dd></div>}
          </dl>
          <p className="frozen-help">
            {labels.help}
          </p>
          <div className="frozen-actions">
            <SignOutButton label={labels.signOut} />
          </div>
        </div>
      </div>
    </div>
  );
}