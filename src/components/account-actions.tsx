"use client";

import { useActionState } from "react";
import { Plus, ArrowDownToLine } from "lucide-react";
import { depositAction, openAccountAction, type LedgerState } from "@/lib/ledger/actions";

export type FundableAccount = { id: string; label: string; currency: string };

export function AccountActions({ accounts }: { accounts: FundableAccount[] }) {
  const [openState, openFormAction, opening] = useActionState<LedgerState, FormData>(openAccountAction, null);
  const [depositState, depositFormAction, depositing] = useActionState<LedgerState, FormData>(depositAction, null);

  return (
    <section className="panel ledger-panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Account services</h2>
          <p className="section-caption">Open a new account or fund an existing one</p>
        </div>
      </div>
      <div className="ledger-grid">
        <form className="ledger-form" action={openFormAction} noValidate>
          <h3 className="ledger-form-title">Open an account</h3>
          <label className="ledger-field">
            <span>Account type</span>
            <select name="type" defaultValue="Current">
              <option value="Current">Private current account</option>
              <option value="Deposit">Term deposit</option>
            </select>
          </label>
          <label className="ledger-field">
            <span>Currency</span>
            <select name="currency" defaultValue="USD">
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="CHF">CHF</option>
              <option value="GBP">GBP</option>
            </select>
          </label>
          <label className="ledger-field">
            <span>Opening amount</span>
            <input name="openingAmount" type="number" min="0" step="0.01" defaultValue="0" inputMode="decimal" />
          </label>
          {openState?.error && <p className="form-error" role="alert">{openState.error}</p>}
          {openState?.success && <p className="form-success" role="status">{openState.success}</p>}
          <button className="primary-action" type="submit" disabled={opening}>
            <Plus size={14} aria-hidden="true" /> {opening ? "Opening…" : "Open account"}
          </button>
        </form>

        <form className="ledger-form" action={depositFormAction} noValidate>
          <h3 className="ledger-form-title">Deposit funds</h3>
          {accounts.length === 0 ? (
            <p className="ledger-empty">Open an account first — once it exists you can fund it here.</p>
          ) : (
            <>
              <label className="ledger-field">
                <span>Into account</span>
                <select name="accountId" defaultValue={accounts[0].id}>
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
            </>
          )}
        </form>
      </div>
    </section>
  );
}