"use client";

import { useState, type FormEvent } from "react";
import { LockKeyhole, Send, X } from "lucide-react";
import type { ProfileCopy } from "@/lib/i18n/profile-copy";

/**
 * A change request is submitted as a secure message rather than writing the
 * record. That keeps statutory identity data behind the relationship team's
 * verification step while still giving the client a clear, auditable action.
 */
export function ProfileChangeRequest({
  fieldLabel,
  currentValue,
  clientName,
  clientNumber,
  copy,
  mode = "change"
}: {
  fieldLabel: string;
  currentValue: string;
  clientName: string;
  clientNumber: string;
  copy: ProfileCopy;
  /** `complete` is used when the field is empty: the client is adding, not changing. */
  mode?: "change" | "complete";
}) {
  const adding = mode === "complete";
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<"success" | "error" | null>(null);

  const close = () => {
    if (sending) return;
    setOpen(false);
    setResult(null);
    setValue("");
    setReason("");
    setConsent(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!value.trim() || !reason.trim() || !consent) return;
    setSending(true);
    setResult(null);
    try {
      const body = [
        adding ? copy.change.completeTitle : copy.change.title,
        `${copy.change.field}: ${fieldLabel}`,
        `${copy.change.current}: ${currentValue !== "—" ? currentValue : copy.values["Not provided"]}`,
        `${copy.change.newValue}: ${value.trim()}`,
        `${copy.change.reason}: ${reason.trim()}`,
        `Client: ${clientName} (${clientNumber})`
      ].join("\n");

      const response = await fetch("/api/support/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body,
          contextPath: "/client/profile",
          contextLabel: `${adding ? copy.change.completeTitle : copy.change.title}: ${fieldLabel}`
        })
      });
      if (!response.ok) throw new Error("FAILED");
      setResult("success");
    } catch {
      setResult("error");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button className="profile-field-action" type="button" onClick={() => setOpen(true)}>
        <LockKeyhole size={11} aria-hidden="true" />
        {adding ? copy.actions.add : copy.actions.requestChange}
      </button>

      {open && (
        <div className="profile-dialog-backdrop" role="presentation" onClick={close}>
          <section
            className="panel profile-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-change-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="profile-dialog-head">
              <div>
                <h2 id="profile-change-title">{adding ? copy.change.completeTitle : copy.change.title}</h2>
                <p>{adding ? copy.change.completeIntro : copy.change.intro}</p>
              </div>
              <button type="button" onClick={close} aria-label={copy.actions.close} disabled={sending}>
                <X size={15} aria-hidden="true" />
              </button>
            </header>

            {result === "success" ? (
              <div className="profile-dialog-result success">
                <p>{copy.change.success}</p>
                <button className="row-action" type="button" onClick={close}>{copy.actions.close}</button>
              </div>
            ) : (
              <form className="profile-dialog-form" onSubmit={submit}>
                <dl className="profile-dialog-summary">
                  <div><dt>{copy.change.field}</dt><dd>{fieldLabel}</dd></div>
                  <div><dt>{copy.change.current}</dt><dd>{currentValue}</dd></div>
                </dl>
                <label className="ledger-field">
                  <span>{copy.change.newValue}</span>
                  <input
                    type="text"
                    value={value}
                    maxLength={300}
                    required
                    placeholder={copy.change.newValuePlaceholder}
                    onChange={(event) => setValue(event.target.value)}
                  />
                </label>
                <label className="ledger-field">
                  <span>{copy.change.reason}</span>
                  <textarea
                    rows={3}
                    value={reason}
                    maxLength={1200}
                    required
                    placeholder={copy.change.reasonPlaceholder}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </label>
                <label className="profile-consent">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => setConsent(event.target.checked)}
                  />
                  <span>{copy.change.consent}</span>
                </label>
                {result === "error" && <p className="form-error" role="alert">{copy.change.error}</p>}
                <div className="profile-dialog-actions">
                  <button className="row-action muted" type="button" onClick={close} disabled={sending}>
                    {copy.change.cancel}
                  </button>
                  <button className="primary-action" type="submit" disabled={sending || !consent || !value.trim() || !reason.trim()}>
                    <Send size={14} aria-hidden="true" />
                    {adding ? copy.change.completeSubmit : copy.change.submit}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </>
  );
}
