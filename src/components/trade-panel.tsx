"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { tradeAction, type LedgerState } from "@/lib/ledger/actions";
import type { BankingCopy } from "@/lib/i18n/banking-copy";

export type TradeAccount = { id: string; label: string; currency: string };
export type TradeInstrument = { symbol: string; name: string; currency: string; price: number };

/**
 * Order entry. Two pre-conditions are enforced here rather than only on submit:
 * there has to be cash in the settlement account, and "Sell" only appears once
 * a position exists, so the client never gets an error for an action the screen
 * already knew was impossible.
 */
export function TradePanel({
  accounts,
  instruments,
  labels,
  disabledReason,
  hasPositions = true,
  funded = true,
  fundHref = "/client/accounts",
  fundLabel
}: {
  accounts: TradeAccount[];
  instruments: TradeInstrument[];
  labels: BankingCopy["trade"];
  disabledReason?: string | null;
  hasPositions?: boolean;
  funded?: boolean;
  fundHref?: string;
  fundLabel?: string;
}) {
  const [state, formAction, pending] = useActionState<LedgerState, FormData>(tradeAction, null);
  const blocked = Boolean(disabledReason);

  return (
    <section className="panel ledger-panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">{labels.title}</h2>
          <p className="section-caption">{labels.caption}</p>
        </div>
        <ArrowLeftRight size={16} className="muted-icon" aria-hidden="true" />
      </div>
      {blocked ? (
        <p className="ledger-empty ledger-pad" role="status">{disabledReason}</p>
      ) : accounts.length === 0 ? (
        <p className="ledger-empty ledger-pad">{labels.noAccount}</p>
      ) : !funded ? (
        <div className="panel-body">
          <p className="gate-note" role="status">
            {labels.fundFirst}
            {fundLabel ? <Link href={fundHref}> {fundLabel}</Link> : null}
          </p>
        </div>
      ) : (
        <form className="ledger-form ledger-form-wide" action={formAction} noValidate>
          <div className="ledger-inline">
            <label className="ledger-field">
              <span>{labels.side}</span>
              <select name="side" defaultValue="Buy">
                <option value="Buy">{labels.buy}</option>
                {hasPositions && <option value="Sell">{labels.sell}</option>}
              </select>
            </label>
            <label className="ledger-field">
              <span>{labels.account}</span>
              <select name="accountId" defaultValue={accounts[0].id}>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.label} · {account.currency}
                  </option>
                ))}
              </select>
            </label>
            <label className="ledger-field">
              <span>{labels.instrument}</span>
              <select name="symbol" defaultValue={instruments[0]?.symbol}>
                {instruments.map((item) => (
                  <option key={item.symbol} value={item.symbol}>
                    {item.symbol} · {item.name} · {item.currency} {item.price.toFixed(2)}
                  </option>
                ))}
              </select>
            </label>
            <label className="ledger-field">
              <span>{labels.quantity}</span>
              <input name="quantity" type="number" min="0.01" step="0.01" placeholder="0" inputMode="decimal" required />
            </label>
          </div>
          {!hasPositions && <p className="ledger-form-hint">{labels.noPositionsSell}</p>}
          {state?.error && <p className="form-error" role="alert">{state.error}</p>}
          {state?.success && <p className="form-success" role="status">{state.success}</p>}
          <button className="primary-action" type="submit" disabled={pending}>
            <ArrowLeftRight size={14} aria-hidden="true" /> {pending ? labels.submitting : labels.submit}
          </button>
        </form>
      )}
    </section>
  );
}
