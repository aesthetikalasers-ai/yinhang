"use client";

import { useActionState, useEffect, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { Send } from "lucide-react";
import { ConfirmForm, type ConfirmReview } from "@/components/confirm-form";
import { transferAction, type LedgerState } from "@/lib/ledger/actions";
import { formatMoney } from "@/lib/format";
import { interpolate } from "@/lib/i18n/interpolate";
import type { ClientCopy } from "@/lib/i18n/client-copy";
import type { TransferRecipient } from "@/lib/transfers/recipients";
import { useToast } from "@/components/ui/toast";

export type FundableAccount = {
  id: string;
  label: string;
  currency: string;
  /** Spendable balance in the account's own currency. */
  available: number;
};

export type SelectableBeneficiary = {
  id: string;
  name: string;
  clientNumber: string;
  state: "READY" | "COOLING" | "BLOCKED";
};

export type RecipientPickerLabels = {
  saved: string;
  choose: string;
  others: string;
  coolingOption: string;
  /** Shown when the client has no saved beneficiary yet. */
  empty?: string;
  /** Link label to the beneficiary page. */
  manage?: string;
};

export type BeneficiaryPickerLabels = RecipientPickerLabels;

/** Strips thousands separators and rejects anything that is not a number. */
function readAmount(data: FormData): number | null {
  const raw = String(data.get("amount") ?? "").replace(/,/g, "").trim();
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

/**
 * The client holds a single account, opened for them at registration, so this
 * panel moves money out of it — there is no "open an account" affordance and no
 * self-service deposit: money only arrives when the bank records an incoming
 * payment on the account.
 *
 * The instruction is read back before it is sent: the amount, the account and
 * the recipient are restated in a confirmation step, so a mistyped figure
 * cannot be posted by a single click. The available balance sits next to the
 * amount field, and a "Max" control fills it, so the limit is visible before the
 * instruction is attempted.
 *
 * While the account is still awaiting its opening deposit, only the funding note
 * is rendered: offering a transfer form with a placeholder recipient and a zero
 * balance would guarantee a failed instruction.
 */
export function AccountActions({
  accounts,
  disabledReason,
  labels,
  beneficiaryLabels,
  beneficiaries = [],
  recipients = [],
  awaitingFunding = false
}: {
  accounts: FundableAccount[];
  disabledReason?: string | null;
  labels: ClientCopy["accounts"];
  beneficiaryLabels?: BeneficiaryPickerLabels;
  beneficiaries?: SelectableBeneficiary[];
  /** Clients a transfer can be addressed to; the form picks from this list. */
  recipients?: TransferRecipient[];
  awaitingFunding?: boolean;
}) {
  const [transferState, transferFormAction, sending] = useActionState<LedgerState, FormData>(transferAction, null);
  const { toast } = useToast();
  const transferAmountRef = useRef<HTMLInputElement>(null);
  const [recipient, setRecipient] = useState("");

  const prevTransferState = useRef<LedgerState | null>(null);

  useEffect(() => {
    if (transferState?.success && prevTransferState.current?.success !== transferState.success) {
      toast({ title: transferState.success, variant: "success" });
    }
    if (transferState?.error && prevTransferState.current?.error !== transferState.error) {
      toast({ title: transferState.error, variant: "destructive" });
    }
    prevTransferState.current = transferState ?? null;
  }, [transferState, toast]);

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

  const fillMax = (ref: RefObject<HTMLInputElement | null>, amount: number) => {
    const input = ref.current;
    if (!input) return;
    input.value = amount.toFixed(2);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  };

  const selectedBeneficiary =
    beneficiaries.find((beneficiary) => beneficiary.clientNumber === recipient) ?? null;
  const otherClients = recipients.filter(
    (item) => !beneficiaries.some((beneficiary) => beneficiary.clientNumber === item.clientNumber)
  );

  const validateTransfer = (data: FormData): ConfirmReview => {
    const chosen = beneficiaries.find(
      (beneficiary) => beneficiary.id === String(data.get("beneficiaryId") ?? "")
    );
    const recipient = chosen?.clientNumber ?? String(data.get("toClientNumber") ?? "").trim();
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
        { label: labels.recipientNumber, value: chosen ? `${chosen.name} · ${recipient}` : recipient },
        { label: labels.amount, value: formatMoney(amount, first.currency) },
        { label: labels.reference, value: String(data.get("reference") ?? "").trim() || "—" }
      ]
    };
  };

  if (awaitingFunding) {
    return (
      <section className="panel ledger-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{labels.services}</h2>
            <p className="section-caption">{labels.fundFirstTitle}</p>
          </div>
        </div>
        <p className="ledger-empty ledger-pad" role="status">{labels.fundFirstBody}</p>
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
          <input type="hidden" name="beneficiaryId" value={selectedBeneficiary?.id ?? ""} />
          <label className="ledger-field">
            <span>{labels.recipientNumber}</span>
            <select
              name="toClientNumber"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              required
            >
              <option value="" disabled>
                {beneficiaryLabels?.choose ?? labels.recipientNumber}
              </option>
              {beneficiaries.length > 0 && (
                <optgroup label={beneficiaryLabels?.saved ?? ""}>
                  {beneficiaries.map((beneficiary) => (
                    <option
                      key={beneficiary.id}
                      value={beneficiary.clientNumber}
                      disabled={beneficiary.state !== "READY"}
                    >
                      {beneficiary.name} · {beneficiary.clientNumber}
                      {beneficiary.state !== "READY"
                        ? ` (${beneficiaryLabels?.coolingOption ?? ""})`
                        : ""}
                    </option>
                  ))}
                </optgroup>
              )}
              {otherClients.length > 0 && (
                <optgroup label={beneficiaryLabels?.others ?? ""}>
                  {otherClients.map((item) => (
                    <option key={item.clientNumber} value={item.clientNumber}>
                      {item.displayName} · {item.clientNumber}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            {beneficiaries.length === 0 && beneficiaryLabels?.empty && (
              <span className="ledger-form-hint">
                {beneficiaryLabels.empty}
                {beneficiaryLabels.manage && (
                  <>
                    {" "}
                    <Link className="profile-inline-link" href="/client/payees">
                      {beneficiaryLabels.manage}
                    </Link>
                  </>
                )}
              </span>
            )}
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
      </div>
    </section>
  );
}
