"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Send } from "lucide-react";
import { submitKycAction, saveKycIdentityAction, type KycActionState } from "@/lib/kyc/actions";
import { KYC_DOCUMENT_TYPES, type KycDocumentType } from "@/lib/kyc/policy";
import type { KycCopy } from "@/lib/i18n/kyc-copy";

export function KycUpload({ copy }: { copy: KycCopy }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<KycDocumentType>("PASSPORT");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return;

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
      if (fileRef.current) fileRef.current.value = "";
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
    <form className="signin-form" onSubmit={submit}>
      <h3 className="ledger-form-title">{copy.uploadTitle}</h3>

      <label>
        <span>{copy.typeLabel}</span>
        <select value={type} onChange={(event) => setType(event.target.value as KycDocumentType)}>
          {KYC_DOCUMENT_TYPES.map((value) => (
            <option key={value} value={value}>
              {copy.docType[value]}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span>{copy.fileLabel}</span>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          required
        />
      </label>

      <p className="signin-help">{copy.sizeHint}</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {done && <p className="form-success" role="status">{copy.uploaded}</p>}

      <button className="primary-action" type="submit" disabled={busy}>
        <Upload size={14} aria-hidden="true" />
        {busy ? copy.uploading : copy.uploadAction}
      </button>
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
      <div className="panel-body">
        <ul className="detail-list">
          <li><span>{copy.fullName}</span><strong>{values.fullName || "—"}</strong></li>
          <li><span>{copy.dateOfBirth}</span><strong>{values.dateOfBirth || "—"}</strong></li>
          <li><span>{copy.nationality}</span><strong>{values.nationality || "—"}</strong></li>
          <li><span>{copy.countryOfResidence}</span><strong>{values.countryOfResidence || "—"}</strong></li>
        </ul>
        <p className="footnote">{copy.locked}</p>
      </div>
    );
  }

  return (
    <form className="signin-form" action={action} noValidate>
      <label>
        <span>{copy.fullName}</span>
        <input name="displayName" type="text" maxLength={160} defaultValue={values.fullName} required />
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

  return (
    <form className="signin-form" action={action}>
      <h3 className="ledger-form-title">{copy.submitTitle}</h3>
      <p className="signin-help">{copy.submitBody}</p>
      {state?.error && <p className="form-error" role="alert">{copy.errors[state.error] ?? state.error}</p>}
      {state?.success && <p className="form-success" role="status">{copy.submitted}</p>}
      <button className="primary-action" type="submit" disabled={pending || !enabled}>
        <Send size={14} aria-hidden="true" />
        {pending ? copy.submitting : copy.submitAction}
      </button>
    </form>
  );
}
