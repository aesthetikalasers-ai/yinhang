"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { ConfirmForm, type ConfirmReview } from "@/components/confirm-form";
import { tradeAction, type LedgerState } from "@/lib/ledger/actions";
import { formatMoney } from "@/lib/format";
import { interpolate } from "@/lib/i18n/interpolate";
import type { BankingCopy } from "@/lib/i18n/banking-copy";

export type TradeAccount = { id: string; label: string; currency: string };
export type TradeInstrument = { symbol: string; name: string; currency: string; price: number };

/**
 * Order entry. Two pre-conditions are enforced here rather than only on submit:
 * there has to be cash in the settlement account, and "Sell" only appears once
 * a position exists, so the client never gets an error for an action the screen
 * already knew was impossible.
 *
 * The order is read back before it is sent, together with the estimated value at
 * the reference price, so a misplaced decimal in the quantity is caught while it
 * is still reversible.
 */
export function TradePanel({
  accounts,
  instruments,
  labels,
  disabledReason,
  hasPositions = true,
  funded = true,
  availableCash,
  fundHref = "/client/accounts",
  fundLabel,
  initialSymbol
}: {
  accounts: TradeAccount[];
  instruments: TradeInstrument[];
  labels: BankingCopy["trade"];
  disabledReason?: string | null;
  hasPositions?: boolean;
  funded?: boolean;
  /** Spendable cash in the settlement currency; enables the buying-power check. */
  availableCash?: number;
  fundHref?: string;
  fundLabel?: string;
  /** Symbol carried in from the product shelf, preselected in the ticket. */
  initialSymbol?: string | null;
}) {
  const [state, formAction, pending] = useActionState<LedgerState, FormData>(tradeAction, null);
  const blocked = Boolean(disabledReason);

  const validate = (data: FormData): ConfirmReview => {
    const side = String(data.get("side") ?? "Buy");
    const account = accounts.find((item) => item.id === String(data.get("accountId")));
    const instrument = instruments.find((item) => item.symbol === String(data.get("symbol")));
    const raw = String(data.get("quantity") ?? "").replace(/,/g, "").trim();
    const quantity = Number(raw);

    if (!raw || !Number.isFinite(quantity) || quantity <= 0) {
      return { valid: false, error: labels.quantityRequired, rows: [] };
    }

    const estimate = instrument ? quantity * instrument.price : 0;
    const currency = instrument?.currency ?? account?.currency ?? "USD";
    if (
      side === "Buy" &&
      instrument &&
      account &&
      instrument.currency === account.currency &&
      availableCash !== undefined &&
      estimate > availableCash
    ) {
      return {
        valid: false,
        error: interpolate(labels.buyingPower, {
          amount: formatMoney(estimate, currency),
          available: formatMoney(availableCash, currency)
        }),
        rows: []
      };
    }

    return {
      valid: true,
      rows: [
        { label: labels.side, value: side === "Sell" ? labels.sell : labels.buy },
        { label: labels.account, value: account ? `${account.label} · ${account.currency}` : "—" },
        { label: labels.instrument, value: instrument ? `${instrument.symbol} · ${instrument.name}` : String(data.get("symbol") ?? "") },
        { label: labels.quantity, value: String(quantity) },
        { label: labels.estimate, value: formatMoney(estimate, currency) }
      ]
    };
  };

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
        <ConfirmForm
          className="ledger-form ledger-form-wide"
          action={formAction}
          pending={pending}
          title={labels.reviewTitle}
          caption={labels.reviewCaption}
          confirmLabel={labels.confirmOrder}
          backLabel={labels.reviewBack}
          submitLabel={<><ArrowLeftRight size={14} aria-hidden="true" /> {labels.submit}</>}
          pendingLabel={labels.submitting}
          validate={validate}
        >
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
              <select name="symbol" defaultValue={initialSymbol ?? instruments[0]?.symbol}>
                {instruments.map((item) => (
                  <option key={item.symbol} value={item.symbol}>
                    {item.symbol} · {item.name} · {item.currency} {item.price.toFixed(2)}
                  </option>
                ))}
              </select>
            </label>
            <label className="ledger-field">
              <span>{labels.quantity}</span>
              <input name="quantity" type="number" min="0.01" step="0.01" placeholder="0.00" inputMode="decimal" required />
            </label>
          </div>
          {!hasPositions && <p className="ledger-form-hint">{labels.noPositionsSell}</p>}
          {state?.error && <p className="form-error" role="alert">{state.error}</p>}
          {state?.success && <p className="form-success" role="status">{state.success}</p>}
        </ConfirmForm>
      )}
    </section>
  );
}
