type SeriesPoint = { label: string; value: number };

/** Filled area trend line. Server-renderable, no client JS. */
export function AreaChart({
  series,
  secondary,
  height = 180,
  label
}: {
  series: SeriesPoint[];
  secondary?: SeriesPoint[];
  height?: number;
  label: string;
}) {
  const width = 640;
  const pad = { top: 12, right: 8, bottom: 22, left: 8 };
  const all = [...series.map((p) => p.value), ...(secondary?.map((p) => p.value) ?? [])];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;

  const toX = (i: number, len: number) => pad.left + (i * (width - pad.left - pad.right)) / (len - 1);
  const toY = (v: number) => pad.top + (1 - (v - min) / span) * (height - pad.top - pad.bottom);

  const line = (pts: SeriesPoint[]) =>
    pts.map((p, i) => `${i === 0 ? "M" : "L"}${toX(i, pts.length).toFixed(1)},${toY(p.value).toFixed(1)}`).join(" ");

  const areaClose = `${toX(series.length - 1, series.length).toFixed(1)},${height - pad.bottom} ${toX(0, series.length).toFixed(1)},${height - pad.bottom}`;
  const areaPath = `${line(series)} L${areaClose.replace(" ", " L")} Z`;

  return (
    <figure className="chart-figure" role="img" aria-label={label}>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="chart-svg">
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1f4938" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#1f4938" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((r) => (
          <line
            key={r}
            x1={pad.left}
            x2={width - pad.right}
            y1={pad.top + r * (height - pad.top - pad.bottom)}
            y2={pad.top + r * (height - pad.top - pad.bottom)}
            stroke="#eef1ee"
            strokeWidth="1"
          />
        ))}
        <path d={areaPath} fill="url(#areaFill)" stroke="none" />
        {secondary && (
          <path d={line(secondary)} fill="none" stroke="#c2cdc4" strokeWidth="1.5" strokeDasharray="4 4" />
        )}
        <path d={line(series)} fill="none" stroke="#1f4938" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {series.map((p, i) => (
          <circle key={p.label} cx={toX(i, series.length)} cy={toY(p.value)} r={i === series.length - 1 ? 3.2 : 0} fill="#1f4938" />
        ))}
      </svg>
      <div className="chart-axis">
        {series.map((p, i) => (
          <span key={p.label} className={i % 2 === 0 || series.length <= 8 ? "" : "chart-axis-hide"}>
            {p.label}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** Minimal sparkline for table rows and metric cards. */
export function Sparkline({ values, positive = true, width = 96, height = 26 }: { values: number[]; positive?: boolean; width?: number; height?: number }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const path = values
    .map((v, i) => {
      const x = (i * width) / (values.length - 1);
      const y = height - 2 - ((v - min) / span) * (height - 4);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="sparkline">
      <path d={path} fill="none" stroke={positive ? "#2f6b4e" : "#a8563f"} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** Donut chart for asset allocation. */
export function DonutChart({
  slices,
  centerLabel,
  centerSub,
  size = 168,
  label = "Asset allocation"
}: {
  slices: { label: string; value: number; color: string }[];
  centerLabel: string;
  centerSub?: string;
  size?: number;
  label?: string;
}) {
  const total = slices.reduce((sum, s) => sum + s.value, 0) || 1;
  const radius = size / 2 - 14;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="donut-chart" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {slices.map((slice) => {
            const length = (slice.value / total) * circumference;
            const dash = `${Math.max(length - 2.5, 0)} ${circumference - Math.max(length - 2.5, 0)}`;
            const el = (
              <circle
                key={slice.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth="20"
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += length;
            return el;
          })}
        </g>
      </svg>
      <div className="donut-chart-center">
        <strong>{centerLabel}</strong>
        {centerSub && <span>{centerSub}</span>}
      </div>
    </div>
  );
}

/** Horizontal stacked bar, used for allocation and weight columns. */
export function WeightBar({ value, max, color = "#1f4938" }: { value: number; max: number; color?: string }) {
  const width = Math.max(2, Math.min(100, (value / max) * 100));
  return (
    <span className="weight-bar" aria-hidden="true">
      <span className="weight-bar-fill" style={{ width: `${width}%`, background: color }} />
    </span>
  );
}
