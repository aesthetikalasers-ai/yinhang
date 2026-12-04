/**
 * Portfolio view model.
 *
 * The page renders what this module returns; it does not compute performance
 * itself. That separation keeps one rule in one place: a figure is either
 * supported by a confirmed valuation, or it is explicitly unavailable.
 */

import type { ClientDataset } from "@/lib/client-dataset";
import type { Holding } from "@/lib/client-data";
import type { ValuationPoint } from "@/lib/portfolio/valuations";

export type PortfolioPhase =
  | "noAccount"
  | "awaitingFunding"
  | "fundedNoPositions"
  | "positionsNoValuation"
  | "valued";

export const PERIODS = ["1M", "3M", "6M", "YTD", "1Y", "ALL"] as const;
export type PeriodKey = (typeof PERIODS)[number];

export type PerformancePoint = {
  asOf: string;
  portfolioPct: number;
  benchmarkPct: number | null;
};

export type PeriodReturn = {
  portfolioPct: number;
  benchmarkPct: number | null;
  excessPct: number | null;
  from: string;
  to: string;
};

export type AllocationRow = {
  key: string;
  label: string;
  color: string;
  amount: number;
  weight: number;
  costBase: number;
  unrealisedBase: number;
};

export type PortfolioView = {
  phase: PortfolioPhase;
  hasPositions: boolean;
  hasValuationHistory: boolean;
  valuationCount: number;
  topHoldings: Holding[];
  topWeight: number;
  costBasisBase: number;
  unrealisedBase: number;
  unrealisedPct: number | null;
  dayChange: number;
  dayChangePct: number;
  allocationRows: AllocationRow[];
  compliance: {
    supportAgentAssigned: boolean;
    riskAssessed: boolean;
    kycStatus: ClientDataset["client"]["kycStatus"];
  };
};

/** Confirmed points only, oldest first. Never reconstructed from holdings. */
export function confirmedValuations(dataset: ClientDataset): ValuationPoint[] {
  return dataset.valuationHistory
    .filter(
      (point) =>
        point.isFinal &&
        Number.isFinite(point.cumulativeReturnPct) &&
        !Number.isNaN(new Date(point.asOf).getTime())
    )
    .sort((a, b) => a.asOf.localeCompare(b.asOf));
}

export function resolvePortfolioPhase(dataset: ClientDataset): PortfolioPhase {
  if (dataset.accounts.length === 0) return "noAccount";

  const hasValue = dataset.investedBase > 0 || dataset.summary.cash > 0 || dataset.summary.deposits > 0;
  if (!hasValue && dataset.transactions.length === 0) return "awaitingFunding";

  if (dataset.holdings.length === 0) return "fundedNoPositions";

  return confirmedValuations(dataset).length >= 2 ? "valued" : "positionsNoValuation";
}

function startOfPeriod(period: PeriodKey, now: Date): Date | null {
  const start = new Date(now.getTime());
  switch (period) {
    case "1M":
      start.setMonth(start.getMonth() - 1);
      return start;
    case "3M":
      start.setMonth(start.getMonth() - 3);
      return start;
    case "6M":
      start.setMonth(start.getMonth() - 6);
      return start;
    case "YTD":
      return new Date(now.getFullYear(), 0, 1);
    case "1Y":
      start.setFullYear(start.getFullYear() - 1);
      return start;
    case "ALL":
      return null;
  }
}

/**
 * Rebase a cumulative return index to the first observation in the window.
 * The first rendered point is therefore always 0%, and the caption reports the
 * actual observation dates instead of a hard-coded calendar range.
 */
export function buildPerformanceSeries(
  valuations: ValuationPoint[],
  period: PeriodKey,
  now = new Date()
): PerformancePoint[] {
  if (valuations.length < 2) return [];

  const start = startOfPeriod(period, now);
  let baseIndex = 0;

  if (start) {
    const firstAfter = valuations.findIndex((point) => new Date(point.asOf) >= start);
    if (firstAfter < 0) return [];
    const lastBefore = valuations.reduce(
      (index, point, current) => (new Date(point.asOf) < start ? current : index),
      -1
    );
    baseIndex = lastBefore >= 0 ? lastBefore : firstAfter;
  }

  const window = valuations.slice(baseIndex);
  if (window.length < 2) return [];

  const base = window[0];
  const basePortfolio = 1 + base.cumulativeReturnPct / 100;
  const baseBenchmark =
    base.benchmarkCumulativePct === null ? null : 1 + base.benchmarkCumulativePct / 100;

  return window.map((point) => {
    const portfolio = 1 + point.cumulativeReturnPct / 100;
    const benchmark =
      point.benchmarkCumulativePct === null ? null : 1 + point.benchmarkCumulativePct / 100;

    return {
      asOf: point.asOf,
      portfolioPct: (portfolio / basePortfolio - 1) * 100,
      benchmarkPct:
        benchmark === null || baseBenchmark === null
          ? null
          : (benchmark / baseBenchmark - 1) * 100
    };
  });
}

export function periodReturn(
  valuations: ValuationPoint[],
  period: PeriodKey,
  now = new Date()
): PeriodReturn | null {
  const series = buildPerformanceSeries(valuations, period, now);
  if (series.length < 2) return null;

  const first = series[0];
  const last = series[series.length - 1];
  const portfolioPct = last.portfolioPct;
  const benchmarkPct = last.benchmarkPct;

  return {
    portfolioPct,
    benchmarkPct,
    excessPct: benchmarkPct === null ? null : portfolioPct - benchmarkPct,
    from: first.asOf,
    to: last.asOf
  };
}

export function buildPortfolioView(dataset: ClientDataset): PortfolioView {
  const valuations = confirmedValuations(dataset);
  const topHoldings = [...dataset.holdings].sort((a, b) => b.baseValue - a.baseValue).slice(0, 5);
  const topWeight = topHoldings.reduce((sum, holding) => sum + holding.weight, 0);

  const allocationRows: AllocationRow[] = dataset.allocation.map((slice) => {
    const members = dataset.holdings.filter((holding) => holding.assetClass === slice.key);
    const costBase = members.reduce((sum, holding) => sum + (holding.costBase ?? holding.baseValue), 0);
    const amount = members.reduce((sum, holding) => sum + holding.baseValue, 0);
    return {
      key: slice.key,
      label: slice.label,
      color: slice.color,
      amount,
      weight: slice.value,
      costBase,
      unrealisedBase: amount - costBase
    };
  });

  return {
    phase: resolvePortfolioPhase(dataset),
    hasPositions: dataset.holdings.length > 0,
    hasValuationHistory: valuations.length >= 2,
    valuationCount: valuations.length,
    topHoldings,
    topWeight,
    costBasisBase: dataset.summary.costBasisBase,
    unrealisedBase: dataset.summary.unrealisedBase,
    unrealisedPct: dataset.summary.unrealisedPct,
    dayChange: dataset.summary.portfolioDayChange,
    dayChangePct: dataset.summary.portfolioDayChangePct,
    allocationRows,
    compliance: {
      supportAgentAssigned: dataset.client.supportAgentAssigned,
      riskAssessed: dataset.client.riskAssessed,
      kycStatus: dataset.client.kycStatus
    }
  };
}
