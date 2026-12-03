"use client";

import { type ReactNode } from "react";

export type EmptyStateProps = {
  icon: ReactNode;
  title: string;
  body?: string;
  action?: {
    label: string;
    href: string;
  };
  className?: string;
};

export function EmptyState({
  icon,
  title,
  body,
  action,
  className = ""
}: EmptyStateProps) {
  return (
    <section className={["empty-state", "p-8", className].filter(Boolean).join(" ")}>
      <span className="empty-icon">{icon}</span>
      <h2 className="empty-title">{title}</h2>
      {body && <p className="empty-copy">{body}</p>}
      {action && (
        <div className="mt-6 flex items-center gap-3">
          <a
            href={action.href}
            className="inline-flex items-center justify-center min-w-[150px] min-h-10 rounded-9 border border-forest-line bg-forest text-white px-5 py-2 text-[11px] font-semibold text-center no-underline hover:bg-forest-deep transition-colors"
          >
            {action.label}
          </a>
        </div>
      )}
    </section>
  );
}