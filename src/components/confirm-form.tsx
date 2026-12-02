"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";

export type ConfirmRow = { label: string; value: string };

/**
 * Result of checking the submitted values on the client.
 *
 * `valid: false` keeps the instruction on the page with an inline message, so a
 * client is never asked to confirm something the form already knows is wrong.
 */
export type ConfirmReview = { valid: boolean; error?: string; rows: ConfirmRow[] };

/**
 * A form that shows the instruction once before it is sent.
 *
 * Money movements and orders are the only writes in the portal that cannot be
 * undone from the client side, so the values are read back from the submitted
 * form and restated for confirmation. The confirm control re-submits with a
 * bypass flag, which lets the same markup work without a second code path.
 */
export function ConfirmForm({
  action,
  pending,
  className,
  validate,
  title,
  caption,
  confirmLabel,
  backLabel,
  submitLabel,
  pendingLabel,
  children
}: {
  action: (formData: FormData) => void;
  pending: boolean;
  className?: string;
  validate: (data: FormData) => ConfirmReview;
  title: string;
  caption?: string;
  confirmLabel: string;
  backLabel: string;
  submitLabel: ReactNode;
  pendingLabel: ReactNode;
  children: ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const bypass = useRef(false);
  const [review, setReview] = useState<ConfirmReview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const close = () => setReview(null);

  useEffect(() => {
    if (!review) return;
    confirmRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [review]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (bypass.current) {
      bypass.current = false;
      return;
    }
    event.preventDefault();
    const result = validate(new FormData(event.currentTarget));
    setError(result.error ?? null);
    if (!result.valid) {
      setReview(null);
      return;
    }
    setReview(result);
  };

  const confirm = () => {
    bypass.current = true;
    setReview(null);
    formRef.current?.requestSubmit();
  };

  return (
    <form ref={formRef} className={className} action={action} onSubmit={handleSubmit} noValidate>
      {children}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="primary-action" type="submit" disabled={pending}>
        {pending ? pendingLabel : submitLabel}
      </button>
      {review && (
        <div className="confirm-overlay" role="presentation">
          <div
            className="confirm-card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-caption"
          >
            <span className="confirm-badge"><ShieldCheck size={18} aria-hidden="true" /></span>
            <h2 className="confirm-title" id="confirm-title">{title}</h2>
            <p className="confirm-caption" id="confirm-caption">{caption}</p>
            <dl className="confirm-rows">
              {review.rows.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
            <div className="confirm-actions">
              <button className="secondary-action" type="button" onClick={close}>{backLabel}</button>
              <button className="primary-action" type="button" ref={confirmRef} onClick={confirm}>
                {confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}