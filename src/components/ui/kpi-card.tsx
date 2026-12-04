"use client";

import { formatMoneySigned, formatPctSigned } from "@/lib/format";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { Badge } from "./badge";
import { type ReactNode } from "react";

export type KpiCardProps = {
  label: string;
  value: ReactNode;
  delta?: {
    amount: number;
    pct: number;
    period: string;
    positive?: boolean;
  };
  trend?: number[];
  icon?: ReactNode;
  footer?: ReactNode;
  className?: string;
};

const money = (value: number) => formatMoneySigned(value, "USD");
const pct = (value: number) => formatPctSigned(value);

/**
 * Professional banking KPI card: label, large monospaced value, optional
 * sparkline trend, delta chip with up/down arrow, and optional footer note.
 */
export function KpiCard({
  label,
  value,
  delta,
  trend,
  icon,
  footer,
  className = ""
}: KpiCardProps) {
  const showTrend = trend && trend.length > 1;

  return (
    <article
      className={[
        "panel",
        "kpi-card",
        "p-6",
        "hover-border",
        "transition-all duration-200",
        className
      ].filter(Boolean).join(" ")}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="kpi-label">{label}</p>
          <div className="mt-3 flex items-baseline gap-2">
            {icon && (
              <span className="shrink-0 text-forest">{icon}</span>
            )}
            <span className="kpi-value whitespace-nowrap font-variant-numeric">{value}</span>
          </div>
          {footer && <p className="mt-2 kpi-foot">{footer}</p>}
        </div>
        <div className="flex flex-col items-end gap-2">
          {delta && delta.amount !== 0 && (
            <Badge
              variant={delta.positive ?? delta.amount > 0 ? "positive" : "negative"}
              size="sm"
            >
              <span className="flex items-center gap-1.5">
                {delta.positive ?? delta.amount > 0 ? (
                  <ArrowUpRight size={10} strokeWidth={1.6} />
                ) : (
                  <ArrowDownRight size={10} strokeWidth={1.6} />
                )}
                <span className="font-variant-numeric">
                  {money(delta.amount)}
                  {delta.pct !== 0 && <> ({pct(delta.pct)})</>}
                </span>
                <span className="hidden text-[10px] sm:inline">{delta.period}</span>
              </span>
            </Badge>
          )}
          {showTrend && (
            <div className="w-24 h-6 flex items-end gap-0.5 opacity-60">
              {trend.map((v, i) => (
                <span
                  key={i}
                  className="block w-[2px] rounded-t-sm bg-line-2"
                  style={{
                    height: `${((v - Math.min(...trend)) /
                      (Math.max(...trend) - Math.min(...trend) || 1)) *
                      100}%`
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}