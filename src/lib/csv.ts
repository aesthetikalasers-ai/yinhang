/**
 * Client-side file export helpers.
 *
 * The portal exposes several tabular views (transactions, document library,
 * statement archive). Each of them exports exactly what the user can currently
 * see, so the exported file always matches the on-screen filter state.
 */

export type CsvCell = string | number | null | undefined;

function escapeCell(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: CsvCell[][]): string {
  return [headers, ...rows].map((row) => row.map(escapeCell).join(",")).join("\r\n");
}

/** Trigger a browser download for the given rows. */
export function downloadCsv(filename: string, headers: string[], rows: CsvCell[][]): void {
  // The BOM keeps Excel from mangling the non-ASCII characters in the dataset.
  const blob = new Blob([`\uFEFF${toCsv(headers, rows)}`], {
    type: "text/csv;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
