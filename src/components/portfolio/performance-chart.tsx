"use client";

import { useId, useMemo, useState } from "react";
import { formatDate, formatPct } from "@/lib/format";
import {
  PERIODS,
  buildPerformanceSeries,
  type PeriodKey
} from "@/lib/portfolio/derive";
import type { ValuationPoint } from "@/lib/portfolio/valuations";

type Props = {
  valuations: ValuationPoint[];
  locale: string;
  portfolioLabel: string;
  benchmarkLabel: string;
  periodLabels: Record<PeriodKey, string>;
  hoverHint: string;
};

const WIDTH = 720;
const HEIGHT = 250;
const PAD = { top: 18, right: 18, bottom: 26, left: 44 };

/**
 * Performance chart.
 *
 * Periods are computed from the confirmed valuation dates, not hard-coded
 * calendar ranges. Hover and keyboard focus expose the same values, so the
 * chart is not mouse-only.
 */
export function PerformanceChart({
  valuations,
  locale,
  portfolioLabel,
  benchmarkLabel,
  periodLabels,
  hoverHint
}: Props) {
  const [period, setPeriod] = useState<PeriodKey>("YTD");
  const [active, setActive] = useState<number | null>(null);
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const series = useMemo(
    () => buildPerformanceSeries(valuations, period),
    [valuations, period]
  );

  const hasBenchmark = series.some((point) => point.benchmarkPct !== null);
  const values = series.flatMap((point) => [
    point.portfolioPct,
    ...(point.benchmarkPct === null ? [] : [point.benchmarkPct])
  ]);
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 0);
  const span = max - min || 1;

  const innerW = WIDTH - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const toX = (index: number) => PAD.left + (index * innerW) / Math.max(series.length - 1, 1);
  const toY = (value: number) => PAD.top + (1 - (value - min) / span) * innerH;

  const path = (key: "portfolioPct" | "benchmarkPct") =>
    series
      .map((point, index) => {
        const value = point[key];
        if (value === null) return "";
        return `${index === 0 ? "M" : "L"}${toX(index).toFixed(1)},${toY(value).toFixed(1)}`;
      })
      .join(" ");

  const areaPath = `${path("portfolioPct")} L${toX(series.length - 1).toFixed(1)},${toY(0).toFixed(1)} L${toX(0).toFixed(1)},${toY(0).toFixed(1)} Z`;

  const activePoint = active === null ? null : series[active];
  const activeX = active === null ? 0 : toX(active);
  const activeY = activePoint === null ? 0 : toY(activePoint.portfolioPct);

  return (
    <div className="performance-chart">
      <div className="performance-toolbar">
        <div className="period-switch" role="group" aria-label={hoverHint}>
          {PERIODS.map((key) => (
            <button
              key={key}
              type="button"
              className={period === key ? "period-button active" : "period-button"}
              aria-pressed={period === key}
              onClick={() => {
                setPeriod(key);
                setActive(null);
              }}
            >
              {periodLabels[key]}
            </button>
          ))}
        </div>
        <div className="chart-legend">
          <span className="legend-item"><i style={{ background: "#1f4938" }} /> {portfolioLabel}</span>
          {hasBenchmark && (
            <span className="legend-item"><i style={{ background: "#c2cdc4" }} /> {benchmarkLabel}</span>
          )}
        </div>
      </div>

      <figure
        className="chart-figure performance-plot"
        role="group"
        aria-label={`${portfolioLabel}: ${formatPct(series[series.length - 1]?.portfolioPct ?? 0)}`}
      >
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="chart-svg">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1f4938" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#1f4938" stopOpacity="0" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((ratio) => {
            const value = max - ratio * span;
            const y = toY(value);
            return (
              <g key={ratio}>
                <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y} y2={y} stroke="#eef1ee" strokeWidth="1" />
                <text x={PAD.left - 8} y={y + 3} textAnchor="end" className="chart-axis-value">
                  {value.toFixed(1)}%
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill={`url(#${gradientId})`} stroke="none" />
          {hasBenchmark && (
            <path
              d={path("benchmarkPct")}
              fill="none"
              stroke="#c2cdc4"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          )}
          <path
            d={path("portfolioPct")}
            fill="none"
            stroke="#1f4938"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {active !== null && (
            <line
              x1={activeX}
              x2={activeX}
              y1={PAD.top}
              y2={HEIGHT - PAD.bottom}
              stroke="#9caf9f"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {series.map((point, index) => (
            <g key={point.asOf}>
              <circle
                cx={toX(index)}
                cy={toY(point.portfolioPct)}
                r={index === series.length - 1 ? 3.2 : 2.4}
                fill="#1f4938"
              />
              <circle
                cx={toX(index)}
                cy={toY(point.portfolioPct)}
                r={12}
                fill="transparent"
                className="chart-point-hit"
                tabIndex={0}
                role="button"
                aria-label={`${formatDate(point.asOf, locale)}: ${formatPct(point.portfolioPct)}`}
                onMouseEnter={() => setActive(index)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
              />
            </g>
          ))}
        </svg>

        {activePoint && (
          <div
            className="chart-tooltip"
            style={{
              left: `${(activeX / WIDTH) * 100}%`,
              top: `${(activeY / HEIGHT) * 100}%`
            }}
          >
            <strong>{formatDate(activePoint.asOf, locale)}</strong>
            <span>{portfolioLabel} {formatPct(activePoint.portfolioPct)}</span>
            {activePoint.benchmarkPct !== null && (
              <span>{benchmarkLabel} {formatPct(activePoint.benchmarkPct)}</span>
            )}
          </div>
        )}

        <div className="chart-axis" aria-hidden="true">
          {series.map((point, index) => (
            <span key={point.asOf} className={index % 2 === 0 || series.length <= 8 ? "" : "chart-axis-hide"}>
              {formatDate(point.asOf, locale)}
            </span>
          ))}
        </div>
      </figure>

      <p className="chart-hint">{hoverHint}</p>
    </div>
  );
}
