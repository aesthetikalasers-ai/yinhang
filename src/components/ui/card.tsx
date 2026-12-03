"use client";

import { type ReactNode } from "react";

export type CardProps = {
  children: ReactNode;
  className?: string;
  padding?: "none" | "sm" | "md" | "lg";
  border?: boolean;
  hover?: boolean;
};

/**
 * Professional banking card. Uses the existing CSS variable palette so it blends
 * with the current shell instead of importing a new design system.
 */
export function Card({
  children,
  className = "",
  padding = "md",
  border = true,
  hover = false
}: CardProps) {
  const pad = {
    none: "p-0",
    sm: "p-5",
    md: "p-6",
    lg: "p-8"
  }[padding];

  return (
    <section
      className={[
        "panel",
        border ? "" : "border-transparent",
        hover ? "hover-border" : "",
        pad,
        className
      ].filter(Boolean).join(" ")}
    >
      {children}
    </section>
  );
}