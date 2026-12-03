"use client";

import { useActionState } from "react";
import { UserPlus } from "lucide-react";
import { addBeneficiaryAction, type BeneficiaryState } from "@/lib/beneficiaries/actions";
import type { BeneficiaryCopy } from "@/lib/i18n/beneficiary-copy";

export function AddBeneficiaryForm({ copy }: { copy: BeneficiaryCopy }) {
  const [state, action, pending] = useActionState<BeneficiaryState, FormData>(
    addBeneficiaryAction,
    null
  );

  return (
    <form className="signin-form" action={action} noValidate>
      <h3 className="ledger-form-title">{copy.addTitle}</h3>
      <label>
        <span>{copy.name}</span>
        <input name="name" type="text" maxLength={160} required />
      </label>
      <label>
        <span>{copy.clientNumber}</span>
        <input name="clientNumber" type="text" maxLength={40} autoComplete="off" spellCheck={false} required />
      </label>
      <label>
        <span>{copy.bankName}</span>
        <input name="bankName" type="text" maxLength={160} />
      </label>
      <label>
        <span>{copy.reference}</span>
        <input name="reference" type="text" maxLength={200} />
      </label>
      {state?.error && <p className="form-error" role="alert">{copy.errors[state.error] ?? state.error}</p>}
      {state?.success && <p className="form-success" role="status">{copy.added}</p>}
      <button className="primary-action" type="submit" disabled={pending}>
        <UserPlus size={14} aria-hidden="true" />
        {pending ? copy.adding : copy.add}
      </button>
    </form>
  );
}
