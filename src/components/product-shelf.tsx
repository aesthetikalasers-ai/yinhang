import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronRight } from "lucide-react";
import { instruments } from "@/lib/ledger/instruments";
import { formatMoney, formatPct } from "@/lib/format";

/**
 * Tradable products, shown as a shelf rather than buried in the trade ticket.
 *
 * The ticket asks "what do you want to buy?" — a client who has not read the
 * catalogue cannot answer it. Listing the products next to the ticket makes the
 * choice concrete: pick a card, land on the ticket with the symbol preselected.
 */
export function ProductShelf({
  labels,
  assetLabel,
  highlight,
  wide = false
}: {
  labels: { title: string; caption: string; buy: string; note: string };
  assetLabel: (assetClass: string) => string;
  /** Full-width page (portfolio) fits a third column the side-by-side panel does not. */
  wide?: boolean;
  /** Symbol carried in from the URL, so the card the client clicked is marked. */
  highlight?: string | null;
}) {
  return (
    <section
      className={`panel product-shelf${wide ? " product-shelf--wide" : ""}`}
      aria-labelledby="product-shelf-title"
    >
      <div className="panel-head">
        <div>
          <h2 className="panel-title" id="product-shelf-title">{labels.title}</h2>
          <p className="section-caption">{labels.caption}</p>
        </div>
        <span className="panel-note">{instruments.length}</span>
      </div>
      <ul className="product-shelf-list">
        {instruments.map((instrument) => (
          <li
            key={instrument.symbol}
            className={`product-card${highlight === instrument.symbol ? " is-active" : ""}`}
          >
            <div className="product-card-head">
              <span className="product-symbol">{instrument.symbol}</span>
              <span className="product-class">{assetLabel(instrument.assetClass)}</span>
            </div>
            <p className="product-name">{instrument.name}</p>
            <div className="product-quote">
              <strong>{formatMoney(instrument.price, instrument.currency)}</strong>
              <span className={instrument.dayChangePct >= 0 ? "positive" : "negative"}>
                {instrument.dayChangePct >= 0
                  ? <ArrowUpRight size={13} />
                  : <ArrowDownRight size={13} />}
                {formatPct(instrument.dayChangePct)}
              </span>
            </div>
            <Link
              className="product-buy"
              href={`/client/holdings?product=${encodeURIComponent(instrument.symbol)}#trade`}
              aria-label={`${labels.buy} ${instrument.symbol}`}
            >
              {labels.buy}
              <ChevronRight size={14} />
            </Link>
          </li>
        ))}
      </ul>
      <p className="product-shelf-note">{labels.note}</p>
    </section>
  );
}