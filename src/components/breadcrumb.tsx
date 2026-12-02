"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";

type BreadcrumbItem = { label: string; href?: string };

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Breadcrumb" className="breadcrumb">
      <ol className="breadcrumb-list">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          // The trailing crumb is the current page: render it as plain text and
          // never as a link, so the crumb trail never points at itself.
          const href = item.href;
          const isCurrent = last || !href;
          return (
            <li key={`${index}-${item.label}`} className="breadcrumb-item">
              {isCurrent || !href ? (
                <span aria-current="page" className="breadcrumb-current">
                  {item.label}
                </span>
              ) : (
                <Link
                  href={href}
                  className={pathname === href ? "breadcrumb-link active" : "breadcrumb-link"}
                >
                  {item.label}
                </Link>
              )}
              {!last && <ChevronRight size={12} strokeWidth={1.5} aria-hidden="true" className="breadcrumb-separator" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
