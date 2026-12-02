/**
 * Confirmed valuation snapshots.
 *
 * The portal never derives performance from current holdings: it only renders
 * snapshots produced by the valuation process. Until that process writes
 * confirmed points, the portfolio page must say “not yet valued” instead of
 * showing a calculated-looking 0.00%.
 *
 * File backend: `.data/valuations.json`, keyed by user id.
 * PostgreSQL backend: wire to `portfolio_valuations` when the valuation job is
 * connected; until then this adapter returns an empty history rather than
 * inventing one.
 */

import { readJson } from "@/lib/storage/json-store";

export type ValuationPoint = {
  /** ISO timestamp of the valuation. */
  asOf: string;
  /** Portfolio market value translated into the base currency. */
  marketValue: number;
  /** Cash sleeve included in the valuation, base currency. */
  cashValue: number;
  /** Time-weighted cumulative return since inception, net of cash flows. */
  cumulativeReturnPct: number;
  /** Benchmark cumulative return on the same basis, or null when unset. */
  benchmarkCumulativePct: number | null;
  /** Only final points are displayed as performance. */
  isFinal: boolean;
};

const SCOPE = "valuations";

function isPoint(value: unknown): value is ValuationPoint {
  if (!value || typeof value !== "object") return false;
  const point = value as Partial<ValuationPoint>;
  return (
    typeof point.asOf === "string" &&
    Number.isFinite(point.marketValue) &&
    Number.isFinite(point.cashValue) &&
    Number.isFinite(point.cumulativeReturnPct) &&
    (point.benchmarkCumulativePct === null || Number.isFinite(point.benchmarkCumulativePct)) &&
    typeof point.isFinal === "boolean"
  );
}

async function readHistory(userId: string): Promise<ValuationPoint[]> {
  const parsed = await readJson<Record<string, unknown>>(SCOPE, {});
  const rows = parsed[userId];
  if (!Array.isArray(rows)) return [];
  return rows.filter(isPoint).sort((a, b) => a.asOf.localeCompare(b.asOf));
}

export async function getValuationHistory(userId: string): Promise<ValuationPoint[]> {
  return readHistory(userId);
}
