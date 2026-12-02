"use client";

import { useEffect, useRef } from "react";
import { ShieldAlert } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";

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
  frozenAt
}: {
  reason: string | null;
  clientNumber: string;
  frozenAt: string | null;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.focus();
  }, []);

  const frozenOn = frozenAt
    ? new Date(frozenAt).toLocaleDateString("en-GB", {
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
        <div className="frozen-brand">
          <span className="brand-mark">瑞</span>
          <span className="brand-name">瑞穗银行</span>
        </div>
        <span className="frozen-badge"><ShieldAlert size={22} aria-hidden="true" /></span>
        <h2 id="frozen-title" className="frozen-title">Account unavailable</h2>
        <p className="frozen-lead">
          This account has been frozen and cannot be used at present.
        </p>
        <div className="frozen-reason" id="frozen-reason">
          <span className="frozen-reason-label">Reason</span>
          <p>{reason?.trim() ? reason : "No reason was provided."}</p>
        </div>
        <dl className="frozen-meta">
          <div><dt>Client number</dt><dd>{clientNumber}</dd></div>
          {frozenOn && <div><dt>Frozen on</dt><dd>{frozenOn}</dd></div>}
        </dl>
        <p className="frozen-help">
          Contact your relationship manager or the private bank service desk to resolve this.
        </p>
        <div className="frozen-actions">
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}