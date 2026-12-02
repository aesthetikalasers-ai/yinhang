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

const PAGE_SIZE = 12;

type SortKey = "date" | "description" | "amount" | "status";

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
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "date", dir: "desc" });
  const [page, setPage] = useState(0);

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
    const matched = transactions.filter((tx) => {
      if (!active.match(tx)) return false;
      if (!needle) return true;
      return [tx.date, tx.description, typeLabel(tx.type), tx.account, tx.currency, statusLabel(tx.status)]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });

    // Sorting is done on the value the column actually shows, so "amount" orders
    // by signed cash movement rather than by absolute size.
    const direction = sort.dir === "asc" ? 1 : -1;
    return [...matched].sort((a, b) => {
      if (sort.key === "amount") return (a.amount - b.amount) * direction;
      const left =
        sort.key === "description" ? a.description
          : sort.key === "status" ? statusLabel(a.status)
            : a.date;
      const right =
        sort.key === "description" ? b.description
          : sort.key === "status" ? statusLabel(b.status)
            : b.date;
      return left.localeCompare(right) * direction;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, query, filter, sort, locale]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const visible = rows.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE);

  const isFiltered = filter !== "all" || query.trim().length > 0;

  const reset = () => {
    setQuery("");
    setFilter("all");
    setPage(0);
  };

  const toggleSort = (key: SortKey) => {
    setPage(0);
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "amount" ? "desc" : "asc" }
    );
  };

  const exportCurrent = () => {
    downloadCsv(
      "transactions.csv",
      [labels.colDate, labels.colDescription, labels.colType, labels.colAccount, labels.colAmount, labels.colCurrency, labels.colStatus],
      rows.map((tx) => [tx.date, tx.description, typeLabel(tx.type), tx.account, tx.amount, tx.currency, statusLabel(tx.status)])
    );
  };

  const sortableHeader = (key: SortKey, label: string, numeric = false) => (
    <th scope="col" className={numeric ? "num" : undefined} aria-sort={sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        className={sort.key === key ? "sort-button active" : "sort-button"}
        type="button"
        onClick={() => toggleSort(key)}
        aria-label={interpolate(labels.sortColumn, { column: label })}
      >
        {label}
        <span className="sort-arrow" aria-hidden="true">
          {sort.key === key ? (sort.dir === "asc" ? "↑" : "↓") : "↕"}
        </span>
      </button>
    </th>
  );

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
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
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
            onClick={() => {
              setFilter(item.key);
              setPage(0);
            }}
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
                {sortableHeader("date", labels.colDate)}
                {sortableHeader("description", labels.colDescription)}
                <th scope="col">{labels.colType}</th>
                <th scope="col">{labels.colAccount}</th>
                {sortableHeader("amount", labels.colAmount, true)}
                <th scope="col">{labels.colCurrency}</th>
                {sortableHeader("status", labels.colStatus)}
              </tr>
            </thead>
            <tbody>
              {visible.map((tx) => (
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
      {(isFiltered || totalPages > 1) && (
        <div className="table-footer-note">
          <span>{interpolate(labels.shown, { shown: rows.length, total: transactions.length })}</span>
          <div className="table-pager-actions">
            {totalPages > 1 && (
              <div className="table-pager">
                <button
                  className="pager-button"
                  type="button"
                  onClick={() => setPage(Math.max(0, currentPage - 1))}
                  disabled={currentPage === 0}
                >
                  {labels.prevPage}
                </button>
                <span className="pager-status">
                  {interpolate(labels.pageOf, { page: currentPage + 1, total: totalPages })}
                </span>
                <button
                  className="pager-button"
                  type="button"
                  onClick={() => setPage(Math.min(totalPages - 1, currentPage + 1))}
                  disabled={currentPage >= totalPages - 1}
                >
                  {labels.nextPage}
                </button>
              </div>
            )}
            {isFiltered && (
              <button className="text-button" type="button" onClick={reset}>{labels.reset}</button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
