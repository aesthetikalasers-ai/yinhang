/**
 * Service tier, in the reader's language.
 *
 * The tier is stored as an English label ("Private Client") because the operator
 * console picks from those values. Printing it straight into a Chinese header is
 * a data leak, not a label: known tiers get translated, anything the bank adds
 * later falls through unchanged rather than showing a raw key.
 */

import type { Translator } from "@/lib/i18n";

const KNOWN: Record<string, Parameters<Translator>[0]> = {
  "Private Client": "client.segment.private",
  Premium: "client.segment.premium",
  "Private Wealth": "client.segment.privateWealth",
  "Family Office": "client.segment.familyOffice"
};

export function segmentLabel(segment: string, t: Translator): string {
  const key = KNOWN[segment.trim()];
  return key ? t(key) : segment;
}