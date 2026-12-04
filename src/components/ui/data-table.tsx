"use client";

import { type ReactNode } from "react";

export type Column = {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
  width?: string;
};

export type DataTableProps = {
  columns: Column[];
  rows: Record<string, ReactNode>[];
  className?: string;
  empty?: {
    icon: ReactNode;
    title: string;
    body: string;
    action?: { label: string; href: string };
  };
};

/**
 * Banking data table: right-aligned numbers, sticky header, hover rows,
 * optional empty state. Built on the existing `.data-table` / `.table-scroll`
 * CSS so it keeps the current visual language.
 */
export function DataTable({
  columns,
  rows,
  className = "",
  empty
}: DataTableProps) {
  if (rows.length === 0 && empty) {
    return (
      <section className="module-empty p-8">
        <span className="empty-icon">{empty.icon}</span>
        <h2 className="empty-title">{empty.title}</h2>
        <p className="empty-copy">{empty.body}</p>
        {empty.action && (
          <div className="mt-6 flex items-center gap-3">
            <a
              href={empty.action.href}
              className="inline-flex items-center justify-center min-w-[150px] min-h-10 rounded-9 border border-forest-line bg-forest text-white px-5 py-2 text-[11px] font-semibold text-center no-underline hover:bg-forest-deep transition-colors"
            >
              {empty.action.label}
            </a>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className={["table-scroll", className].filter(Boolean).join(" ")}>
      <table className="data-table" role="grid" aria-rowcount={rows.length}>
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={
                  col.align === "right"
                    ? "num text-right"
                    : col.align === "center"
                      ? "text-center"
                      : ""
                }
                style={col.width ? { width: col.width } : undefined}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr
              key={rowIndex}
              className="data-row"
              role="row"
              tabIndex={-1}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  data-label={col.label}
                  className={col.align === "right" ? "num" : ""}
                >
                  {row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}