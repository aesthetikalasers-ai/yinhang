"use client";

import { useActionState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { tradeAction, type LedgerState } from "@/lib/ledger/actions";

export type TradeAccount = { id: string; label: string; currency: string };
export type TradeInstrument = { symbol: string; name: string; currency: string; price: number };

export function TradePanel({
  accounts,
  instruments
}: {
  accounts: TradeAccount[];
  instruments: TradeInstrument[];
}) {
  const [state, formAction, pending] = useActionState<LedgerState, FormData>(tradeAction, null);

  return (
    <section className="panel ledger-panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Place an order</h2>
          <p className="section-caption">Settled immediately against your cash account</p>
        </div>
        <ArrowLeftRight size={16} className="muted-icon" aria-hidden="true" />
      </div>
      {accounts.length === 0 ? (
        <p className="ledger-empty ledger-pad">
          Open a cash account first — orders settle from an available balance.
        </p>
      ) : (
        <form className="ledger-form ledger-form-wide" action={formAction} noValidate>
          <div className="ledger-inline">
            <label className="ledger-field">
              <span>Side</span>
              <select name="side" defaultValue="Buy">
                <option value="Buy">Buy</option>
                <option value="Sell">Sell</option>
              </select>
            </label>
            <label className="ledger-field">
              <span>Settlement account</span>
              <select name="accountId" defaultValue={accounts[0].id}>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.label} · {account.currency}
                  </option>
                ))}
              </select>
            </label>
            <label className="ledger-field">
              <span>Instrument</span>
              <select name="symbol" defaultValue={instruments[0]?.symbol}>
                {instruments.map((item) => (
                  <option key={item.symbol} value={item.symbol}>
                    {item.symbol} · {item.name} · {item.currency} {item.price.toFixed(2)}
                  </option>
                ))}
              </select>
            </label>
            <label className="ledger-field">
              <span>Quantity</span>
              <input name="quantity" type="number" min="0.01" step="0.01" placeholder="0" inputMode="decimal" required />
            </label>
          </div>
          {state?.error && <p className="form-error" role="alert">{state.error}</p>}
          {state?.success && <p className="form-success" role="status">{state.success}</p>}
          <button className="primary-action" type="submit" disabled={pending}>
            <ArrowLeftRight size={14} aria-hidden="true" /> {pending ? "Placing…" : "Place order"}
          </button>
        </form>
      )}
    </section>
  );
}