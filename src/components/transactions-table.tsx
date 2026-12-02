"use client";

import { useMemo, useState } from "react";
import { Search, Download, SearchX, Activity } from "lucide-react";
import type { Transaction } from "@/lib/client-data";
import { formatMoney } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";

type FilterKey = "all" | "buys" | "sells" | "income" | "fees" | "pending";

const FILTERS: { key: FilterKey; label: string; match: (tx: Transaction) => boolean }[] = [
  { key: "all", label: "All activity", match: () => true },
  { key: "buys", label: "Buys", match: (tx) => tx.type === "Buy" },
  { key: "sells", label: "Sells", match: (tx) => tx.type === "Sell" },
  { key: "income", label: "Income", match: (tx) => tx.type === "Dividend" || tx.type === "Coupon" },
  { key: "fees", label: "Fees", match: (tx) => tx.type === "Fee" },
  { key: "pending", label: "Pending", match: (tx) => tx.status === "Pending" }
];

export function TransactionsTable({ transactions }: { transactions: Transaction[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const active = FILTERS.find((item) => item.key === filter) ?? FILTERS[0];
    return transactions.filter((tx) => {
      if (!active.match(tx)) return false;
      if (!needle) return true;
      return [tx.date, tx.description, tx.type, tx.account, tx.currency, tx.status]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [transactions, query, filter]);

  const isFiltered = filter !== "all" || query.trim().length > 0;

  const reset = () => {
    setQuery("");
    setFilter("all");
  };

  const exportCurrent = () => {
    downloadCsv(
      "transactions.csv",
      ["Date", "Description", "Type", "Account", "Amount", "Currency", "Status"],
      rows.map((tx) => [tx.date, tx.description, tx.type, tx.account, tx.amount, tx.currency, tx.status])
    );
  };

  return (
    <section className="panel table-panel">
      <div className="panel-head module-table-head">
        <div>
          <h2 className="panel-title">Transaction history</h2>
          <p className="section-caption">
            {rows.length === 0 ? "No entries" : `1 – ${rows.length} of ${transactions.length} entries`}
          </p>
        </div>
        <span className="panel-note">Base currency USD</span>
      </div>
      <div className="module-toolbar">
        <label className="module-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search transactions"
            placeholder="Search description, account or type"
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
            title="Export the rows currently shown"
          >
            <Download size={14} aria-hidden="true" /> Export
          </button>
        </div>
      </div>
      <div className="filter-chip-row">
        {FILTERS.map((item) => (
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
      {rows.length === 0 ? (
        isFiltered ? (
          <div className="module-empty">
            <span className="empty-icon"><SearchX size={18} aria-hidden="true" /></span>
            <p className="empty-title">No entries match your search</p>
            <p className="empty-copy">Try another description, account number or activity type.</p>
            <button className="row-action" type="button" onClick={reset}>Clear filters</button>
          </div>
        ) : (
          <div className="module-empty">
            <span className="empty-icon"><Activity size={18} aria-hidden="true" /></span>
            <p className="empty-title">No transactions yet</p>
            <p className="empty-copy">
              Settled and pending activity appears here once your account is funded.
            </p>
          </div>
        )
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Type</th>
                <th>Account</th>
                <th className="num">Amount</th>
                <th>Currency</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((tx) => (
                <tr key={tx.id} className="data-row">
                  <td data-label="Date">{tx.date}</td>
                  <td className="strong" data-label="Description">{tx.description}</td>
                  <td data-label="Type">{tx.type}</td>
                  <td data-label="Account">{tx.account}</td>
                  <td className={`num strong ${tx.amount >= 0 ? "positive" : ""}`} data-label="Amount">
                    {formatMoney(tx.amount, tx.currency)}
                  </td>
                  <td data-label="Currency">{tx.currency}</td>
                  <td data-label="Status">
                    <span className={`status-badge ${tx.status === "Settled" ? "status-active" : "status-pending"}`}>
                      {tx.status}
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
          <span>{rows.length} of {transactions.length} entries shown</span>
          <button className="text-button" type="button" onClick={reset}>Reset</button>
        </div>
      )}
    </section>
  );
}
