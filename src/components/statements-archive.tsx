"use client";

import { useMemo, useState } from "react";
import { Download, FileText, Search, SearchX } from "lucide-react";
import { downloadCsv } from "@/lib/csv";

export type StatementRecord = {
  id: string;
  title: string;
  period: string;
  periodLabel: string;
  scope: string;
  issuedOn: string | null;
  scheduledFor: string | null;
  pages: number;
  status: string;
};

type StatusFilter = "all" | "issued" | "scheduled";

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "All statements" },
  { key: "issued", label: "Issued" },
  { key: "scheduled", label: "Scheduled" }
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function StatementsArchive({ statements }: { statements: StatementRecord[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return statements.filter((item) => {
      if (status === "issued" && item.status !== "Issued") return false;
      if (status === "scheduled" && item.status !== "Draft") return false;
      if (!needle) return true;
      return [item.title, item.period, item.periodLabel, item.scope, item.status]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [statements, query, status]);

  const isFiltered = status !== "all" || query.trim().length > 0;

  const reset = () => {
    setQuery("");
    setStatus("all");
  };

  const downloadStatement = (item: StatementRecord) => {
    downloadCsv(
      `${slugify(`${item.title} ${item.periodLabel}`)}.csv`,
      ["Field", "Value"],
      [
        ["Statement", item.title],
        ["Period", item.period],
        ["Scope", item.scope],
        ["Status", item.status],
        ["Issued on", item.issuedOn ?? "Not issued"],
        ["Scheduled for", item.scheduledFor ?? "—"],
        ["Pages", item.pages || "—"],
        ["Reference", item.id]
      ]
    );
  };

  return (
    <section className="panel table-panel">
      <div className="module-toolbar">
        <label className="module-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search statements"
            placeholder="Search statement, period or scope"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="module-toolbar-actions">
          <span className="panel-note">{rows.length} of {statements.length}</span>
        </div>
      </div>
      <div className="filter-chip-row">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={item.key === status ? "filter-chip active" : "filter-chip"}
            aria-pressed={item.key === status}
            onClick={() => setStatus(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        isFiltered ? (
          <div className="module-empty">
            <span className="empty-icon"><SearchX size={18} aria-hidden="true" /></span>
            <p className="empty-title">No statements match your search</p>
            <p className="empty-copy">Try a different period, scope or status.</p>
            <button className="row-action" type="button" onClick={reset}>Clear filters</button>
          </div>
        ) : (
          <div className="module-empty">
            <span className="empty-icon"><FileText size={18} aria-hidden="true" /></span>
            <p className="empty-title">No statements yet</p>
            <p className="empty-copy">
              Your first consolidated statement is issued after the account has been open for a full quarter.
            </p>
          </div>
        )
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Statement</th>
                <th>Period</th>
                <th>Scope</th>
                <th className="num">Pages</th>
                <th>Issued</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id} className="data-row">
                  <td>
                    <span className="cell-primary">
                      <FileText size={13} className="cell-icon" aria-hidden="true" />
                      {item.title}
                    </span>
                  </td>
                  <td>{item.period}</td>
                  <td>{item.scope}</td>
                  <td className="num">{item.pages || "—"}</td>
                  <td>{item.issuedOn ?? "—"}</td>
                  <td>
                    <span className={`status-badge ${item.status === "Issued" ? "status-active" : "status-pending"}`}>
                      {item.status}
                    </span>
                  </td>
                  <td>
                    {item.status === "Issued" ? (
                      <button className="row-action" type="button" onClick={() => downloadStatement(item)}>
                        <Download size={13} aria-hidden="true" /> Download
                      </button>
                    ) : (
                      <span className="row-action muted">Scheduled {item.scheduledFor}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
