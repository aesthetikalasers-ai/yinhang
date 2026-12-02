/**
 * Mizuho brand mark.
 *
 * Drawn inline rather than shipped as a bitmap so it stays sharp at every size
 * and costs no extra request. The plate is the official navy, the wordmark is a
 * didone serif in white, and the red sweep sits under the baseline.
 *
 * Colours are fixed on purpose: the logo must not inherit the page palette.
 */

const NAVY = "#002a6b";
const RED = "#e60012";

export function BrandLogo({
  height = 40,
  className
}: {
  height?: number;
  className?: string;
}) {
  const width = Math.round((height * 320) / 110);

  return (
    <svg
      role="img"
      aria-label="瑞穗银行 Mizuho Bank"
      width={width}
      height={height}
      viewBox="0 0 320 110"
      className={className}
      focusable="false"
    >
      <rect width="320" height="110" rx="6" fill={NAVY} />
      <text
        x="160"
        y="72"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="Georgia, 'Times New Roman', 'Songti SC', 'Noto Serif SC', serif"
        fontSize="58"
        fontWeight="700"
        letterSpacing="2.5"
      >
        MIZUHO
      </text>
      {/* Tapered sweep: thick through the middle, hairline at both ends. */}
      <path
        d="M64 93 C120 78 196 78 252 91 L252 94 C196 88 120 88 64 96 Z"
        fill={RED}
      />
    </svg>
  );
}

/** Square mark for the collapsed sidebar, where the full logo cannot fit. */
export function BrandSquare({
  size = 34,
  className
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      role="img"
      aria-label="瑞穗银行 Mizuho Bank"
      width={size}
      height={size}
      viewBox="0 0 110 110"
      className={className}
      focusable="false"
    >
      <rect width="110" height="110" rx="14" fill={NAVY} />
      <text
        x="55"
        y="68"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="Georgia, 'Times New Roman', 'Songti SC', 'Noto Serif SC', serif"
        fontSize="54"
        fontWeight="700"
      >
        M
      </text>
      <path d="M26 84 C44 78 68 78 86 84 L86 87 C68 82 44 82 26 87 Z" fill={RED} />
    </svg>
  );
}

/** Logo plus the one-line caption used in headers and sidebars. */
export function BrandLockup({
  caption,
  height = 40
}: {
  caption?: string;
  height?: number;
}) {
  return (
    <span className="brand-lockup">
      <BrandLogo height={height} className="brand-full" />
      <BrandSquare size={38} className="brand-compact" />
      {caption ? <span className="brand-caption">{caption}</span> : null}
    </span>
  );
}