"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Send, Upload } from "lucide-react";
import { submitKycAction, saveKycIdentityAction, type KycActionState } from "@/lib/kyc/actions";
import { KYC_DOCUMENT_TYPES, type KycDocumentType } from "@/lib/kyc/policy";
import type { KycCopy } from "@/lib/i18n/kyc-copy";
import { FilePicker } from "@/components/ui/file-picker";

/** Mirrors the server limit in `documents/storage`; kept here for pre-flight checks. */
const MAX_KYC_BYTES = 8 * 1024 * 1024;
const ACCEPTED_MIME = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const ACCEPT_ATTR = "application/pdf,image/jpeg,image/png,image/webp";

export function KycUpload({ copy }: { copy: KycCopy }) {
  const router = useRouter();
  const [type, setType] = useState<KycDocumentType>("PASSPORT");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const choose = (next: File | null) => {
    setDone(false);
    setError(null);
    if (!next) {
      setFile(null);
      return;
    }
    // Validated here so the client reads a translated message instead of the
    // browser's own tooltip, and never waits for a round trip to learn the file
    // is the wrong format or too large.
    if (!ACCEPTED_MIME.includes(next.type)) {
      setFile(null);
      setError(copy.invalidType);
      return;
    }
    if (next.size > MAX_KYC_BYTES) {
      setFile(null);
      setError(copy.invalidSize);
      return;
    }
    setFile(next);
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) {
      setError(copy.errors.KYC_NO_DOCUMENTS);
      return;
    }

    setBusy(true);
    setError(null);
    setDone(false);

    const body = new FormData();
    body.append("file", file);
    body.append("type", type);

    try {
      const response = await fetch("/api/kyc/upload", { method: "POST", body });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error || "UPLOAD_FAILED");
      }
      setFile(null);
      setDone(true);
      router.refresh();
    } catch (caught) {
      const code = caught instanceof Error ? caught.message : "UPLOAD_FAILED";
      setError(copy.errors[code] ?? copy.errors.UPLOAD_FAILED ?? code);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="signin-form kyc-upload-form" onSubmit={submit} noValidate>
      <label>
        <span>{copy.typeLabel}</span>
        <select
          value={type}
          onChange={(event) => {
            setType(event.target.value as KycDocumentType);
            setDone(false);
          }}
          disabled={busy}
        >
          {KYC_DOCUMENT_TYPES.map((value) => (
            <option key={value} value={value}>
              {copy.docType[value]}
            </option>
          ))}
        </select>
      </label>

      <div className="kyc-field">
        <span className="kyc-field-label">{copy.fileLabel}</span>
        <FilePicker
          copy={copy.picker}
          file={file}
          onSelect={choose}
          accept={ACCEPT_ATTR}
          disabled={busy}
        />
      </div>

      <p className="signin-help">{copy.sizeHint}</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {done && (
        <p className="form-success kyc-upload-done" role="status">
          <CheckCircle2 size={14} aria-hidden="true" />
          {copy.uploaded}
        </p>
      )}

      <button className="primary-action" type="submit" disabled={busy || !file}>
        <Upload size={14} aria-hidden="true" />
        {busy ? copy.uploading : copy.uploadAction}
      </button>

      <p className="kyc-upload-note">{copy.uploadPanelNote}</p>
    </form>
  );
}

/**
 * The details the client types in themselves. Rendered as a form while the file
 * is still editable, and as plain rows once it has been submitted.
 */
export function KycIdentity({
  copy,
  values,
  editable
}: {
  copy: KycCopy;
  values: { fullName: string; dateOfBirth: string; nationality: string; countryOfResidence: string };
  editable: boolean;
}) {
  const [state, action, pending] = useActionState<KycActionState, FormData>(
    saveKycIdentityAction,
    null
  );

  if (!editable) {
    return (
      <ul className="detail-list">
        <li><span>{copy.fullName}</span><strong>{values.fullName || "—"}</strong></li>
        <li><span>{copy.dateOfBirth}</span><strong>{values.dateOfBirth || "—"}</strong></li>
        <li><span>{copy.nationality}</span><strong>{values.nationality || "—"}</strong></li>
        <li><span>{copy.countryOfResidence}</span><strong>{values.countryOfResidence || "—"}</strong></li>
      </ul>
    );
  }

  return (
    <form className="signin-form" action={action} noValidate>
      {/* Read-only: the name on the statements and audit trail is not something
          the client edits while verifying. */}
      <label>
        <span>{copy.fullName}</span>
        <input type="text" value={values.fullName} readOnly disabled />
      </label>
      <label>
        <span>{copy.dateOfBirth}</span>
        <input name="dateOfBirth" type="date" defaultValue={values.dateOfBirth} required />
      </label>
      <label>
        <span>{copy.nationality}</span>
        <input name="nationality" type="text" maxLength={80} defaultValue={values.nationality} required />
      </label>
      <label>
        <span>{copy.countryOfResidence}</span>
        <input
          name="countryOfResidence"
          type="text"
          maxLength={80}
          defaultValue={values.countryOfResidence}
          required
        />
      </label>
      {state?.error && <p className="form-error" role="alert">{copy.errors[state.error] ?? state.error}</p>}
      {state?.success === "saved" && <p className="form-success" role="status">{copy.saved}</p>}
      <button className="primary-action" type="submit" disabled={pending}>
        {pending ? copy.saving : copy.saveAction}
      </button>
    </form>
  );
}

export function KycSubmit({ copy, enabled }: { copy: KycCopy; enabled: boolean }) {
  const [state, action, pending] = useActionState<KycActionState, FormData>(submitKycAction, null);
  // The button is disabled until both document groups are present; say why,
  // otherwise a greyed control with no explanation reads as a broken form.
  const blocked = !enabled;

  return (
    <form className="signin-form" action={action}>
      <h3 className="ledger-form-title">{copy.submitTitle}</h3>
      <p className="signin-help">{copy.submitBody}</p>
      {state?.error && <p className="form-error" role="alert">{copy.errors[state.error] ?? state.error}</p>}
      {state?.success && <p className="form-success" role="status">{copy.submitted}</p>}
      {blocked && <p className="signin-help kyc-submit-blocked">{copy.submitBlocked}</p>}
      <button className="primary-action" type="submit" disabled={pending || !enabled}>
        <Send size={14} aria-hidden="true" />
        {pending ? copy.submitting : copy.submitAction}
      </button>
    </form>
  );
}
