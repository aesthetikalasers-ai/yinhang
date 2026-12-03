"use client";

import { useActionState } from "react";
import { FileDown } from "lucide-react";
import { generateStatementAction, type StatementState } from "@/lib/statements/actions";
import type { StatementCopy } from "@/lib/i18n/statement-copy";

export function GenerateStatementForm({
  copy,
  maxMonth
}: {
  copy: StatementCopy;
  maxMonth: string;
}) {
  const [state, action, pending] = useActionState<StatementState, FormData>(
    generateStatementAction,
    null
  );

  return (
    <form className="signin-form" action={action}>
      <h3 className="ledger-form-title">{copy.generateTitle}</h3>
      <label>
        <span>{copy.monthLabel}</span>
        <input type="month" name="month" defaultValue={maxMonth} max={maxMonth} required />
      </label>
      {state?.error && <p className="form-error" role="alert">{copy.errors[state.error] ?? copy.errors.GENERIC}</p>}
      {state?.success && <p className="form-success" role="status">{copy.generated}</p>}
      <button className="primary-action" type="submit" disabled={pending}>
        <FileDown size={14} aria-hidden="true" />
        {pending ? copy.generating : copy.generate}
      </button>
    </form>
  );
}
