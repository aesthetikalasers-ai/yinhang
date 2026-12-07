"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronRight } from "lucide-react";
import { formatMoney, formatPct } from "@/lib/format";

export type ShelfProduct = {
  symbol: string;
  name: string;
  /** Stored class key, used for filtering. */
  assetClass: string;
  /** Translated class name, shown on the card and the chips. */
  assetLabel: string;
  currency: string;
  price: number;
  dayChangePct: number;
};

/**
 * The tradable catalogue, one card per product.
 *
 * The ticket asks "how much?" — it cannot answer "of what?". Listing the shelf
 * next to it, with a class filter and the day's move drawn against a zero line,
 * turns an abstract order form into a choice between visible products. Every
 * figure here is a stored reference price; nothing is invented for effect.
 */
export function ProductShelf({
  products,
  labels,
  highlight,
  wide = false,
  buyDisabled = null
}: {
  products: ShelfProduct[];
  labels: {
    title: string;
    caption: string;
    buy: string;
    note: string;
    /** Chip label for "no filter". */
    all: string;
    /** Quote timestamp, if the page knows it. */
    asOf?: string;
  };
  /** Symbol carried in from the URL, so the card the client clicked is marked. */
  highlight?: string | null;
  /** Full-width page (portfolio) fits a third column the side-by-side panel does not. */
  wide?: boolean;
  /** Set when trading is frozen: the buy control stops being a link. */
  buyDisabled?: string | null;
}) {
  const [active, setActive] = useState<string | null>(null);

  const classes = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number }>();
    for (const product of products) {
      const entry = map.get(product.assetClass) ?? {
        key: product.assetClass,
        label: product.assetLabel,
        count: 0
      };
      entry.count += 1;
      map.set(product.assetClass, entry);
    }
    return [...map.values()];
  }, [products]);

  const shown = active ? products.filter((item) => item.assetClass === active) : products;

  return (
    <section
      className={`panel product-shelf${wide ? " product-shelf--wide" : ""}`}
      aria-labelledby="product-shelf-title"
    >
      <div className="panel-head">
        <div>
          <h2 className="display-h3" id="product-shelf-title">{labels.title}</h2>
          <p className="caption">{labels.caption}</p>
        </div>
        <span className="panel-note">{labels.asOf ?? products.length}</span>
      </div>

      <div className="shelf-filters" role="group" aria-label={labels.title}>
        <button
          type="button"
          className={`shelf-chip${active === null ? " is-active" : ""}`}
          aria-pressed={active === null}
          onClick={() => setActive(null)}
        >
          {labels.all}
          <span>{products.length}</span>
        </button>
        {classes.map((entry) => (
          <button
            key={entry.key}
            type="button"
            className={`shelf-chip${active === entry.key ? " is-active" : ""}`}
            aria-pressed={active === entry.key}
            onClick={() => setActive(active === entry.key ? null : entry.key)}
          >
            {entry.label}
            <span>{entry.count}</span>
          </button>
        ))}
      </div>

      <ul className="product-shelf-list">
        {shown.map((product) => {
          const up = product.dayChangePct >= 0;
          // A half-width bar is a 2% move; anything larger clips, so the scale
          // stays comparable between products.
          const extent = Math.min(Math.abs(product.dayChangePct) / 2, 1) * 50;
          return (
            <li
              key={product.symbol}
              className={`product-card${highlight === product.symbol ? " is-active" : ""}`}
            >
              {/* Two clusters: identity on the left, quote and action on the
                  right. They collapse into one column on a card and spread into
                  a single band on the card that fills a leftover row. */}
              <div className="product-card-main">
                <span className="product-symbol">{product.symbol}</span>
                <span className="product-class">{product.assetLabel}</span>
                <p className="product-name">{product.name}</p>
              </div>
              <div className="product-card-side">
                <div className="product-quote">
                  <strong>{formatMoney(product.price, product.currency)}</strong>
                  <span className={up ? "positive" : "negative"}>
                    {up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                    {formatPct(product.dayChangePct)}
                  </span>
                </div>
                <span className="product-move" aria-hidden="true">
                  <i
                    className={up ? "up" : "down"}
                    style={{ width: `${extent}%` }}
                  />
                </span>
                {buyDisabled ? (
                  <span className="product-buy is-disabled" aria-disabled="true" title={buyDisabled}>
                    {labels.buy}
                  </span>
                ) : (
                  <Link
                    className="product-buy"
                    href={`/client/holdings?product=${encodeURIComponent(product.symbol)}#trade`}
                    aria-label={`${labels.buy} ${product.symbol}`}
                  >
                    {labels.buy}
                    <ChevronRight size={14} />
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="product-shelf-note">{labels.note}</p>
    </section>
  );
}