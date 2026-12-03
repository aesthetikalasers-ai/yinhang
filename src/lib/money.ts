/**
 * Money in minor units.
 *
 * The database keeps `Decimal(24,2)`, but every parse, comparison and sum is
 * performed on integer cents. Binary floating point never decides whether a
 * transfer is covered or whether an approval crosses the threshold.
 *
 * `MAX_MINOR` is 90 billion currency units, comfortably inside
 * Number.MAX_SAFE_INTEGER (9.007e15 cents).
 */

export const MAX_MINOR = 9_000_000_000_000;

export type ParseAmountOptions = {
  allowNegative?: boolean;
  /** Reject exactly zero. Defaults to accepting it. */
  allowZero?: boolean;
  maxMinor?: number;
};

/**
 * Parse user input into integer cents.
 *
 * Accepts thousands separators because the forms show them, and nothing else:
 * no exponent, no whitespace inside the number, at most two decimals.
 * Returns null for anything it cannot represent exactly.
 */
export function parseAmountToMinor(raw: unknown, options: ParseAmountOptions = {}): number | null {
  if (raw === null || raw === undefined) return null;

  const text = String(raw).trim().replace(/,/g, "");
  if (!text) return null;

  const match = /^(-?)(\d{1,12})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;

  const negative = match[1] === "-";
  if (negative && !options.allowNegative) return null;

  const whole = Number(match[2]);
  const fraction = Number((match[3] ?? "").padEnd(2, "0"));
  const minor = whole * 100 + fraction;

  if (!Number.isSafeInteger(minor) || minor > MAX_MINOR) return null;
  if (options.maxMinor !== undefined && minor > options.maxMinor) return null;
  if (minor === 0 && options.allowZero === false) return null;

  return negative ? -minor : minor;
}

/** Exact cents from a Decimal column rendered as string or a JS number. */
export function decimalToMinor(value: unknown): number {
  if (value === null || value === undefined) return 0;
  const text =
    typeof value === "number"
      ? Number.isFinite(value)
        ? value.toFixed(2)
        : "0"
      : String(value).trim();
  const minor = parseAmountToMinor(text, { allowNegative: true });
  return minor ?? 0;
}

/** Cents to the number the stores and views already expect. */
export function minorToAmount(minor: number): number {
  return minor / 100;
}

/** Cents to a fixed two-decimal string, safe for a Decimal column. */
export function minorToDecimalString(minor: number): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** Normalise any monetary number to two decimals via integer cents. */
export function normalizeAmount(value: number): number {
  return minorToAmount(decimalToMinor(value));
}

export function addMinor(...values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Threshold comparison done in cents, never in floats. */
export function amountAtLeast(amount: number | string, threshold: number): boolean {
  return decimalToMinor(amount) >= decimalToMinor(threshold);
}
