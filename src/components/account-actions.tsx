"use client";

import { useActionState } from "react";
import { ArrowDownToLine, Send } from "lucide-react";
import { depositAction, transferAction, type LedgerState } from "@/lib/ledger/actions";
import type { ClientCopy } from "@/lib/i18n/client-copy";

export type FundableAccount = { id: string; label: string; currency: string };

/**
 * The client holds a single account, opened for them at registration, so this
 * panel funds it and moves money out of it — there is no "open an account"
 * affordance.
 *
 * While the account is still awaiting its opening deposit, only the funding
 * form is rendered: offering a transfer form with a placeholder recipient and a
 * zero balance would guarantee a failed instruction.
 */
export function AccountActions({
  accounts,
  disabledReason,
  labels,
  awaitingFunding = false
}: {
  accounts: FundableAccount[];
  disabledReason?: string | null;
  labels: ClientCopy["accounts"];
  awaitingFunding?: boolean;
}) {
  const [depositState, depositFormAction, depositing] = useActionState<LedgerState, FormData>(depositAction, null);
  const [transferState, transferFormAction, sending] = useActionState<LedgerState, FormData>(transferAction, null);

  if (disabledReason) {
    return (
      <section className="panel ledger-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{labels.services}</h2>
            <p className="section-caption">{labels.servicesRestricted}</p>
          </div>
        </div>
        <p className="ledger-empty ledger-pad" role="status">{disabledReason}</p>
      </section>
    );
  }

  if (accounts.length === 0) {
    return (
      <section className="panel ledger-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{labels.services}</h2>
            <p className="section-caption">{labels.prepared}</p>
          </div>
        </div>
        <p className="ledger-empty ledger-pad">
          {labels.notCreated}
        </p>
      </section>
    );
  }

  const first = accounts[0];

  const depositForm = (
    <form className="ledger-form" action={depositFormAction} noValidate>
      <h3 className="ledger-form-title">{labels.receiveFunds}</h3>
      <label className="ledger-field">
        <span>{labels.intoAccount}</span>
        <select name="accountId" defaultValue={first.id}>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.label} · {account.currency}
            </option>
          ))}
        </select>
      </label>
      <label className="ledger-field">
        <span>{labels.amount}</span>
        <input name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" inputMode="decimal" required />
      </label>
      <label className="ledger-field">
        <span>{labels.reference}</span>
        <input name="reference" type="text" placeholder={labels.receiveFunds} maxLength={80} />
      </label>
      {depositState?.error && <p className="form-error" role="alert">{depositState.error}</p>}
      {depositState?.success && <p className="form-success" role="status">{depositState.success}</p>}
      <button className="primary-action" type="submit" disabled={depositing}>
        <ArrowDownToLine size={14} aria-hidden="true" /> {depositing ? labels.recording : labels.recordDeposit}
      </button>
    </form>
  );

  if (awaitingFunding) {
    return (
      <section className="panel ledger-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{labels.services}</h2>
            <p className="section-caption">{labels.fundFirstTitle}</p>
          </div>
        </div>
        <div className="panel-body">
          <p className="gate-note" role="status">{labels.fundFirstBody}</p>
        </div>
        <div className="ledger-grid">
          {depositForm}
          <div className="ledger-form">
            <h3 className="ledger-form-title">{labels.sendTransfer}</h3>
            <p className="ledger-form-hint">{labels.fundFirstBody}</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="panel ledger-panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">{labels.services}</h2>
          <p className="section-caption">{labels.servicesCaption}</p>
        </div>
      </div>
      <div className="ledger-grid">
        <form className="ledger-form" action={transferFormAction} noValidate>
          <h3 className="ledger-form-title">{labels.sendTransfer}</h3>
          <input type="hidden" name="accountId" value={first.id} />
          <label className="ledger-field">
            <span>{labels.from}</span>
            <input type="text" value={`${first.label} · ${first.currency}`} readOnly disabled />
          </label>
          <label className="ledger-field">
            <span>{labels.recipientNumber}</span>
            <input
              name="toClientNumber"
              type="text"
              placeholder="PB-0000-0000"
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
              required
            />
          </label>
          <label className="ledger-field">
            <span>{labels.amount}</span>
            <input name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" inputMode="decimal" required />
          </label>
          <label className="ledger-field">
            <span>{labels.reference}</span>
            <input name="reference" type="text" placeholder={labels.reference} maxLength={80} />
          </label>
          {transferState?.error && <p className="form-error" role="alert">{transferState.error}</p>}
          {transferState?.success && <p className="form-success" role="status">{transferState.success}</p>}
          <button className="primary-action" type="submit" disabled={sending}>
            <Send size={14} aria-hidden="true" /> {sending ? labels.sending : labels.send}
          </button>
        </form>
        {depositForm}
      </div>
    </section>
  );
}
