"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Briefcase, ChevronDown, Download, Search } from "lucide-react";
import { WeightBar } from "@/components/charts";
import { EmptyState } from "@/components/ui/empty-state";
import { formatMoney, formatPct, formatQty } from "@/lib/format";

export type RegisterRow = {
  symbol: string;
  name: string;
  assetClass: string;
  assetClassLabel: string;
  quantity: number;
  price: number;
  value: number;
  baseValue: number;
  weight: number;
  dayChangePct: number;
  currency: string;
  costBase?: number;
};

export type RegisterLabels = {
  instrument: string;
  assetClass: string;
  quantity: string;
  price: string;
  marketValue: string;
  weight: string;
  day: string;
  trend: string;
  costBasis: string;
  baseValue: string;
  unrealised: string;
  search: string;
  all: string;
  clear: string;
  export: string;
  noMatch: string;
  emptyTitle: string;
  emptyBody: string;
  fundAccount: string;
  /** Label for the empty-state button when the account already holds cash. */
  startTrade: string;
};

type SortKey =
  | "symbol"
  | "assetClass"
  | "quantity"
  | "price"
  | "baseValue"
  | "weight"
  | "dayChangePct"
  | "unrealised";

const NUMERIC_KEYS: SortKey[] = ["quantity", "price", "baseValue", "weight", "dayChangePct", "unrealised"];

function unrealisedOf(row: RegisterRow): number {
  return row.costBase === undefined ? 0 : row.baseValue - row.costBase;
}

/** Escapes a CSV cell and quotes it when it contains a separator. */
function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function HoldingsRegister({
  rows,
  labels,
  funded = false
}: {
  rows: RegisterRow[];
  labels: RegisterLabels;
  /** Cash is available, so the empty state points at the ticket, not funding. */
  funded?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [assetFilter, setAssetFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("baseValue");
  const [ascending, setAscending] = useState(false);

  const assetOptions = useMemo(() => {
    const seen = new Map<string, string>();
    rows.forEach((row) => seen.set(row.assetClass, row.assetClassLabel));
    return Array.from(seen.entries()).map(([value, label]) => ({ value, label }));
  }, [rows]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = rows.filter((row) => {
      if (assetFilter !== "all" && row.assetClass !== assetFilter) return false;
      if (!needle) return true;
      return row.symbol.toLowerCase().includes(needle) || row.name.toLowerCase().includes(needle);
    });
    const sorted = [...filtered].sort((a, b) => {
      if (sortKey === "symbol" || sortKey === "assetClass") {
        const av = sortKey === "symbol" ? a.symbol : a.assetClassLabel;
        const bv = sortKey === "symbol" ? b.symbol : b.assetClassLabel;
        return av.localeCompare(bv);
      }
      const av = sortKey === "unrealised" ? unrealisedOf(a) : (a[sortKey] as number);
      const bv = sortKey === "unrealised" ? unrealisedOf(b) : (b[sortKey] as number);
      return av - bv;
    });
    return ascending ? sorted : sorted.reverse();
  }, [rows, query, assetFilter, sortKey, ascending]);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setAscending((value) => !value);
      return;
    }
    setSortKey(key);
    setAscending(NUMERIC_KEYS.includes(key) ? false : true);
  };

  const filtersActive = query.trim().length > 0 || assetFilter !== "all";

  const exportCsv = () => {
    const header = [
      labels.instrument,
      labels.assetClass,
      labels.quantity,
      labels.price,
      labels.marketValue,
      labels.baseValue,
      labels.weight,
      labels.day,
      labels.costBasis,
      labels.unrealised
    ];
    const lines = visible.map((row) =>
      [
        row.symbol,
        row.assetClassLabel,
        row.quantity,
        row.price.toFixed(2),
        row.value.toFixed(2),
        row.baseValue.toFixed(2),
        row.weight.toFixed(2),
        row.dayChangePct.toFixed(2),
        row.costBase === undefined ? "" : row.costBase.toFixed(2),
        row.costBase === undefined ? "" : unrealisedOf(row).toFixed(2)
      ]
        .map(csvCell)
        .join(",")
    );
    const csv = [header.map(csvCell).join(","), ...lines].join("\r\n");
    // BOM so Excel reads UTF-8 labels correctly.
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `holdings-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const SortHead = ({
    label,
    sortAs
  }: {
    label: string;
    sortAs: SortKey;
  }) => {
    const active = sortKey === sortAs;
    return (
      <th scope="col">
        <button
          type="button"
          className={active ? "sort-button active" : "sort-button"}
          onClick={() => toggleSort(sortAs)}
          aria-label={label}
        >
          <span>{label}</span>
          {active ? (
            ascending ? <ArrowUp size={11} strokeWidth={2} /> : <ArrowDown size={11} strokeWidth={2} />
          ) : (
            <ChevronDown size={11} strokeWidth={1.6} className="sort-idle" />
          )}
        </button>
      </th>
    );
  };

  if (rows.length === 0) {
    return (
      <section className="panel table-panel">
        <EmptyState
          icon={<Briefcase size={20} />}
          title={labels.emptyTitle}
          body={labels.emptyBody}
          action={
            funded
              ? { label: labels.startTrade, href: "#trade" }
              : { label: labels.fundAccount, href: "/client/accounts" }
          }
        />
      </section>
    );
  }

  return (
    <section className="panel table-panel">
      <div className="register-toolbar">
        <label className="register-search">
          <Search size={13} strokeWidth={1.7} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={labels.search}
            aria-label={labels.search}
          />
        </label>

        <div className="register-actions">
          <div className="register-chips" role="group" aria-label={labels.assetClass}>
            <button
              type="button"
              className={assetFilter === "all" ? "register-chip active" : "register-chip"}
              onClick={() => setAssetFilter("all")}
              aria-pressed={assetFilter === "all"}
            >
              {labels.all}
            </button>
            {assetOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={assetFilter === option.value ? "register-chip active" : "register-chip"}
                onClick={() => setAssetFilter(option.value)}
                aria-pressed={assetFilter === option.value}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="register-export"
            onClick={exportCsv}
            disabled={visible.length === 0}
          >
            <Download size={13} strokeWidth={1.7} aria-hidden="true" />
            {labels.export}
          </button>
        </div>
      </div>

      {filtersActive && (
        <div className="register-result-row">
          <span>
            {visible.length} / {rows.length}
          </span>
          <button
            type="button"
            className="register-clear"
            onClick={() => {
              setQuery("");
              setAssetFilter("all");
            }}
          >
            {labels.clear}
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="module-empty">
          <span className="empty-icon"><Search size={20} aria-hidden="true" /></span>
          <p className="empty-title">{labels.noMatch}</p>
          <div className="empty-actions" style={{ marginTop: 16 }}>
            <button
              type="button"
              className="register-clear"
              onClick={() => {
                setQuery("");
                setAssetFilter("all");
              }}
            >
              {labels.clear}
            </button>
          </div>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <SortHead label={labels.instrument} sortAs="symbol" />
                <SortHead label={labels.assetClass} sortAs="assetClass" />
                <SortHead label={labels.quantity} sortAs="quantity" />
                <SortHead label={labels.price} sortAs="price" />
                <SortHead label={labels.marketValue} sortAs="baseValue" />
                <SortHead label={labels.weight} sortAs="weight" />
                <SortHead label={labels.day} sortAs="dayChangePct" />
                <SortHead label={labels.unrealised} sortAs="unrealised" />
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const unrealised = unrealisedOf(row);
                return (
                  <tr key={row.symbol} id={`position-${encodeURIComponent(row.symbol)}`} className="data-row">
                    <td>
                      <span className="cell-primary">{row.symbol}</span>
                      <span className="cell-muted">{row.name}</span>
                    </td>
                    <td data-label={labels.assetClass}>{row.assetClassLabel}</td>
                    <td className="num" data-label={labels.quantity}>
                      {formatQty(row.quantity)}
                    </td>
                    <td className="num" data-label={labels.price}>
                      {row.price.toFixed(2)}
                    </td>
                    <td className="num strong" data-label={labels.marketValue}>
                      {formatMoney(row.value, row.currency)}
                      {row.currency !== "USD" && (
                        <span className="amount-base">≈ {formatMoney(row.baseValue)}</span>
                      )}
                    </td>
                    <td className="num" data-label={labels.weight}>
                      <span className="weight-cell">
                        <WeightBar value={row.weight} max={28} />
                        <span>{row.weight.toFixed(1)}%</span>
                      </span>
                    </td>
                    <td
                      className={`num ${row.dayChangePct > 0 ? "positive" : row.dayChangePct < 0 ? "negative" : ""}`}
                      data-label={labels.day}
                    >
                      {formatPct(row.dayChangePct)}
                    </td>
                    <td
                      className={`num ${unrealised > 0 ? "positive" : unrealised < 0 ? "negative" : ""}`}
                      data-label={labels.unrealised}
                    >
                      {row.costBase === undefined ? "—" : formatMoney(unrealised)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}