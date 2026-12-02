/**
 * Tradable instrument catalogue.
 *
 * Prices are indicative reference levels captured for this deployment — there
 * is no market data feed, so they do not move. The holdings page states this
 * in its footnote; nothing here is presented as a live quote.
 */

import type { Currency } from "@/lib/client-data";

export type Instrument = {
  symbol: string;
  name: string;
  assetClass: "Equity" | "Fund" | "Fixed income" | "Commodity" | "Cash";
  currency: Currency;
  /** Indicative price per unit, in the instrument's own currency. */
  price: number;
  /** Indicative move for the current business day, in percent. */
  dayChangePct: number;
};

export const instruments: Instrument[] = [
  { symbol: "AAPL", name: "Apple Inc.", assetClass: "Equity", currency: "USD", price: 214.32, dayChangePct: 0.62 },
  { symbol: "MSFT", name: "Microsoft Corp.", assetClass: "Equity", currency: "USD", price: 421.88, dayChangePct: -0.31 },
  { symbol: "VOO", name: "Vanguard S&P 500 ETF", assetClass: "Fund", currency: "USD", price: 512.44, dayChangePct: 0.24 },
  { symbol: "GLD", name: "SPDR Gold Shares", assetClass: "Commodity", currency: "USD", price: 246.18, dayChangePct: 1.05 },
  { symbol: "NESN", name: "Nestlé S.A.", assetClass: "Equity", currency: "CHF", price: 88.42, dayChangePct: -0.74 }
];

export function instrumentBySymbol(symbol: string): Instrument | null {
  return instruments.find((item) => item.symbol === symbol) ?? null;
}
