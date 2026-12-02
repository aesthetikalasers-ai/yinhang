"use client";

import { useMemo, useState } from "react";
import { Search, Download, SearchX, Activity } from "lucide-react";
import type { Transaction } from "@/lib/client-data";
import { formatDate, formatMoney } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import { interpolate } from "@/lib/i18n/interpolate";
import type { ClientCopy } from "@/lib/i18n/client-copy";

type FilterKey = "all" | "buys" | "sells" | "income" | "fees" | "pending";

const TYPE_KEYS: Record<string, keyof ClientCopy["transactions"]> = {
  Buy: "typeBuy",
  Sell: "typeSell",
  Dividend: "typeDividend",
  Coupon: "typeCoupon",
  Fee: "typeFee",
  Transfer: "typeTransfer",
  Deposit: "typeDeposit",
  Withdrawal: "typeWithdrawal"
};

export function TransactionsTable({
  transactions,
  labels,
  locale
}: {
  transactions: Transaction[];
  labels: ClientCopy["transactions"];
  locale: string;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");

  const typeLabel = (type: Transaction["type"]) => {
    const key = TYPE_KEYS[type];
    return key ? labels[key] : type;
  };
  const statusLabel = (status: Transaction["status"]) =>
    status === "Settled" ? labels.statusSettled : status === "Pending" ? labels.statusPending : labels.statusCancelled;

  const filters: { key: FilterKey; label: string; match: (tx: Transaction) => boolean }[] = [
    { key: "all", label: labels.filterAll, match: () => true },
    { key: "buys", label: labels.filterBuys, match: (tx) => tx.type === "Buy" },
    { key: "sells", label: labels.filterSells, match: (tx) => tx.type === "Sell" },
    { key: "income", label: labels.filterIncome, match: (tx) => tx.type === "Dividend" || tx.type === "Coupon" },
    { key: "fees", label: labels.filterFees, match: (tx) => tx.type === "Fee" },
    { key: "pending", label: labels.filterPending, match: (tx) => tx.status === "Pending" }
  ];

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const active = filters.find((item) => item.key === filter) ?? filters[0];
    return transactions.filter((tx) => {
      if (!active.match(tx)) return false;
      if (!needle) return true;
      return [tx.date, tx.description, typeLabel(tx.type), tx.account, tx.currency, statusLabel(tx.status)]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, query, filter]);

  const isFiltered = filter !== "all" || query.trim().length > 0;

  const reset = () => {
    setQuery("");
    setFilter("all");
  };

  const exportCurrent = () => {
    downloadCsv(
      "transactions.csv",
      [labels.colDate, labels.colDescription, labels.colType, labels.colAccount, labels.colAmount, labels.colCurrency, labels.colStatus],
      rows.map((tx) => [tx.date, tx.description, typeLabel(tx.type), tx.account, tx.amount, tx.currency, statusLabel(tx.status)])
    );
  };

  return (
    <section className="panel table-panel">
      <div className="panel-head module-table-head">
        <div>
          <h2 className="panel-title">{labels.history}</h2>
          <p className="section-caption">
            {rows.length === 0
              ? labels.emptyTitle
              : interpolate(labels.shown, { shown: rows.length, total: transactions.length })}
          </p>
        </div>
        <span className="panel-note">{interpolate(labels.baseCurrency, { currency: "USD" })}</span>
      </div>
      {transactions.length > 0 && (
        <>
      <div className="module-toolbar">
        <label className="module-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label={labels.search}
            placeholder={labels.search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="module-toolbar-actions">
          <button
            className="module-filter"
            type="button"
            onClick={exportCurrent}
            disabled={rows.length === 0}
            title={labels.export}
          >
            <Download size={14} aria-hidden="true" /> {labels.export}
          </button>
        </div>
      </div>
      <div className="filter-chip-row">
        {filters.map((item) => (
          <button
            key={item.key}
            type="button"
            className={item.key === filter ? "filter-chip active" : "filter-chip"}
            aria-pressed={item.key === filter}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>
        </>
      )}
      {rows.length === 0 ? (
        isFiltered ? (
          <div className="module-empty">
            <span className="empty-icon"><SearchX size={18} aria-hidden="true" /></span>
            <p className="empty-title">{labels.noMatchTitle}</p>
            <p className="empty-copy">{labels.noMatchBody}</p>
            <button className="row-action" type="button" onClick={reset}>{labels.clearFilters}</button>
          </div>
        ) : (
          <div className="module-empty">
            <span className="empty-icon"><Activity size={18} aria-hidden="true" /></span>
            <p className="empty-title">{labels.emptyTitle}</p>
            <p className="empty-copy">{labels.emptyBody}</p>
          </div>
        )
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{labels.colDate}</th>
                <th scope="col">{labels.colDescription}</th>
                <th scope="col">{labels.colType}</th>
                <th scope="col">{labels.colAccount}</th>
                <th scope="col" className="num">{labels.colAmount}</th>
                <th scope="col">{labels.colCurrency}</th>
                <th scope="col">{labels.colStatus}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((tx) => (
                <tr key={tx.id} className="data-row">
                  <td data-label={labels.colDate}>{formatDate(tx.date, locale)}</td>
                  <td className="strong" data-label={labels.colDescription}>{tx.description}</td>
                  <td data-label={labels.colType}>{typeLabel(tx.type)}</td>
                  <td data-label={labels.colAccount}>{tx.account}</td>
                  <td className={`num strong ${tx.amount >= 0 ? "positive" : ""}`} data-label={labels.colAmount}>
                    {formatMoney(tx.amount, tx.currency)}
                  </td>
                  <td data-label={labels.colCurrency}>{tx.currency}</td>
                  <td data-label={labels.colStatus}>
                    <span className={`status-badge ${tx.status === "Settled" ? "status-active" : "status-pending"}`}>
                      {statusLabel(tx.status)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {isFiltered && (
        <div className="table-footer-note">
          <span>{interpolate(labels.shown, { shown: rows.length, total: transactions.length })}</span>
          <button className="text-button" type="button" onClick={reset}>{labels.reset}</button>
        </div>
      )}
    </section>
  );
}
