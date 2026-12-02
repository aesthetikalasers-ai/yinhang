"use client";

import { useActionState } from "react";
import { ArrowDownToLine, Send } from "lucide-react";
import { depositAction, transferAction, type LedgerState } from "@/lib/ledger/actions";

export type FundableAccount = { id: string; label: string; currency: string };

/**
 * The client holds a single account, opened for them at registration, so this
 * panel funds it and moves money out of it — there is no "open an account"
 * affordance.
 */
export function AccountActions({ accounts }: { accounts: FundableAccount[] }) {
  const [depositState, depositFormAction, depositing] = useActionState<LedgerState, FormData>(depositAction, null);
  const [transferState, transferFormAction, sending] = useActionState<LedgerState, FormData>(transferAction, null);

  if (accounts.length === 0) {
    return (
      <section className="panel ledger-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Account services</h2>
            <p className="section-caption">Your account is being prepared</p>
          </div>
        </div>
        <p className="ledger-empty ledger-pad">
          Your private current account has not been created yet. Contact your relationship team if this persists.
        </p>
      </section>
    );
  }

  const first = accounts[0];

  return (
    <section className="panel ledger-panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Account services</h2>
          <p className="section-caption">Fund your account or send money to another client</p>
        </div>
      </div>
      <div className="ledger-grid">
        <form className="ledger-form" action={transferFormAction} noValidate>
          <h3 className="ledger-form-title">Send a transfer</h3>
          <input type="hidden" name="accountId" value={first.id} />
          <label className="ledger-field">
            <span>From</span>
            <input type="text" value={`${first.label} · ${first.currency}`} readOnly disabled />
          </label>
          <label className="ledger-field">
            <span>Recipient client number</span>
            <input
              name="toClientNumber"
              type="text"
              placeholder="PB-2026-0000"
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
              required
            />
          </label>
          <label className="ledger-field">
            <span>Amount</span>
            <input name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" inputMode="decimal" required />
          </label>
          <label className="ledger-field">
            <span>Reference</span>
            <input name="reference" type="text" placeholder="Shown to both parties" maxLength={80} />
          </label>
          {transferState?.error && <p className="form-error" role="alert">{transferState.error}</p>}
          {transferState?.success && <p className="form-success" role="status">{transferState.success}</p>}
          <button className="primary-action" type="submit" disabled={sending}>
            <Send size={14} aria-hidden="true" /> {sending ? "Sending…" : "Send transfer"}
          </button>
        </form>

        <form className="ledger-form" action={depositFormAction} noValidate>
          <h3 className="ledger-form-title">Receive funds</h3>
          <label className="ledger-field">
            <span>Into account</span>
            <select name="accountId" defaultValue={first.id}>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.label} · {account.currency}
                </option>
              ))}
            </select>
          </label>
          <label className="ledger-field">
            <span>Amount</span>
            <input name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" inputMode="decimal" required />
          </label>
          <label className="ledger-field">
            <span>Reference</span>
            <input name="reference" type="text" placeholder="Incoming transfer" maxLength={80} />
          </label>
          {depositState?.error && <p className="form-error" role="alert">{depositState.error}</p>}
          {depositState?.success && <p className="form-success" role="status">{depositState.success}</p>}
          <button className="primary-action" type="submit" disabled={depositing}>
            <ArrowDownToLine size={14} aria-hidden="true" /> {depositing ? "Recording…" : "Record deposit"}
          </button>
        </form>
      </div>
    </section>
  );
}