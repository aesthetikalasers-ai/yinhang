"use client";

import { useActionState, useRef, useState, type RefObject } from "react";
import { ArrowDownToLine, Send } from "lucide-react";
import { ConfirmForm, type ConfirmReview } from "@/components/confirm-form";
import { depositAction, transferAction, type LedgerState } from "@/lib/ledger/actions";
import { formatMoney } from "@/lib/format";
import { interpolate } from "@/lib/i18n/interpolate";
import type { ClientCopy } from "@/lib/i18n/client-copy";

export type FundableAccount = {
  id: string;
  label: string;
  currency: string;
  /** Spendable balance in the account's own currency. */
  available: number;
};

/** Strips thousands separators and rejects anything that is not a number. */
function readAmount(data: FormData): number | null {
  const raw = String(data.get("amount") ?? "").replace(/,/g, "").trim();
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

/**
 * The client holds a single account, opened for them at registration, so this
 * panel funds it and moves money out of it — there is no "open an account"
 * affordance.
 *
 * Both instructions are read back before they are sent: the amount, the account
 * and the recipient are restated in a confirmation step, so a mistyped figure
 * cannot be posted by a single click. The available balance sits next to each
 * amount field, and a "Max" control fills it, so the limit is visible before the
 * instruction is attempted.
 *
 * While the account is still awaiting its opening deposit, only the funding form
 * is rendered: offering a transfer form with a placeholder recipient and a zero
 * balance would guarantee a failed instruction.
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
  const depositAmountRef = useRef<HTMLInputElement>(null);
  const transferAmountRef = useRef<HTMLInputElement>(null);
  const [depositAccountId, setDepositAccountId] = useState(accounts[0]?.id ?? "");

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
  const depositAccount = accounts.find((account) => account.id === depositAccountId) ?? first;

  const fillMax = (ref: RefObject<HTMLInputElement | null>, amount: number) => {
    const input = ref.current;
    if (!input) return;
    input.value = amount.toFixed(2);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  };

  const validateDeposit = (data: FormData): ConfirmReview => {
    const account = accounts.find((item) => item.id === String(data.get("accountId"))) ?? first;
    const amount = readAmount(data);
    if (amount === null || amount <= 0) {
      return { valid: false, error: labels.amountRequired, rows: [] };
    }
    return {
      valid: true,
      rows: [
        { label: labels.intoAccount, value: `${account.label} · ${account.currency}` },
        { label: labels.amount, value: formatMoney(amount, account.currency) },
        { label: labels.reference, value: String(data.get("reference") ?? "").trim() || "—" }
      ]
    };
  };

  const validateTransfer = (data: FormData): ConfirmReview => {
    const recipient = String(data.get("toClientNumber") ?? "").trim();
    const amount = readAmount(data);
    if (!recipient) return { valid: false, error: labels.recipientRequired, rows: [] };
    if (amount === null || amount <= 0) return { valid: false, error: labels.amountRequired, rows: [] };
    if (amount > first.available) {
      return {
        valid: false,
        error: interpolate(labels.amountTooHigh, { amount: formatMoney(first.available, first.currency) }),
        rows: []
      };
    }
    return {
      valid: true,
      rows: [
        { label: labels.from, value: `${first.label} · ${first.currency}` },
        { label: labels.recipientNumber, value: recipient },
        { label: labels.amount, value: formatMoney(amount, first.currency) },
        { label: labels.reference, value: String(data.get("reference") ?? "").trim() || "—" }
      ]
    };
  };

  const depositForm = (
    <ConfirmForm
      className="ledger-form"
      action={depositFormAction}
      pending={depositing}
      title={labels.reviewDepositTitle}
      caption={labels.reviewCaption}
      confirmLabel={labels.confirmDeposit}
      backLabel={labels.reviewBack}
      submitLabel={<><ArrowDownToLine size={14} aria-hidden="true" /> {labels.recordDeposit}</>}
      pendingLabel={labels.recording}
      validate={validateDeposit}
    >
      <h3 className="ledger-form-title">{labels.receiveFunds}</h3>
      <label className="ledger-field">
        <span>{labels.intoAccount}</span>
        <select
          name="accountId"
          defaultValue={first.id}
          onChange={(event) => setDepositAccountId(event.target.value)}
        >
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.label} · {account.currency}
            </option>
          ))}
        </select>
      </label>
      <label className="ledger-field">
        <span>{labels.amount}</span>
        <span className="ledger-amount-row">
          <input ref={depositAmountRef} name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" inputMode="decimal" required />
        </span>
      </label>
      <p className="ledger-available">
        {interpolate(labels.availableToSend, {
          amount: formatMoney(depositAccount.available, depositAccount.currency)
        })}
      </p>
      <label className="ledger-field">
        <span>{labels.reference}</span>
        <input name="reference" type="text" placeholder={labels.receiveFunds} maxLength={80} />
      </label>
      {depositState?.error && <p className="form-error" role="alert">{depositState.error}</p>}
      {depositState?.success && <p className="form-success" role="status">{depositState.success}</p>}
    </ConfirmForm>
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
        <ConfirmForm
          className="ledger-form"
          action={transferFormAction}
          pending={sending}
          title={labels.reviewTransferTitle}
          caption={labels.reviewCaption}
          confirmLabel={labels.confirmTransfer}
          backLabel={labels.reviewBack}
          submitLabel={<><Send size={14} aria-hidden="true" /> {labels.send}</>}
          pendingLabel={labels.sending}
          validate={validateTransfer}
        >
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
            <span className="ledger-amount-row">
              <input ref={transferAmountRef} name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" inputMode="decimal" required />
              <button
                className="ledger-max"
                type="button"
                onClick={() => fillMax(transferAmountRef, first.available)}
                aria-label={interpolate(labels.availableToSend, {
                  amount: formatMoney(first.available, first.currency)
                })}
              >
                {labels.maxAmount}
              </button>
            </span>
          </label>
          <p className="ledger-available">
            {interpolate(labels.availableToSend, { amount: formatMoney(first.available, first.currency) })}
          </p>
          <label className="ledger-field">
            <span>{labels.reference}</span>
            <input name="reference" type="text" placeholder={labels.reference} maxLength={80} />
          </label>
          {transferState?.error && <p className="form-error" role="alert">{transferState.error}</p>}
          {transferState?.success && <p className="form-success" role="status">{transferState.success}</p>}
        </ConfirmForm>
        {depositForm}
      </div>
    </section>
  );
}
