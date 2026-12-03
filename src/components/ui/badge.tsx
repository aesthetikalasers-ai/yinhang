"use client";

import { type ReactNode } from "react";

export type BadgeVariant =
  | "default"
  | "forest"
  | "positive"
  | "negative"
  | "warning"
  | "muted";

export type BadgeProps = {
  children: ReactNode;
  className?: string;
  variant?: BadgeVariant;
  size?: "sm" | "md";
};

const VARIANT: Record<BadgeVariant, string> = {
  default: "border line-2 bg-surface-3 text-muted",
  forest: "border forest-line bg-forest-tint text-forest",
  positive: "border forest-line bg-forest-tint text-forest",
  negative: "border negative-line bg-negative-tint text-negative",
  warning: "border warning-line bg-warning-tint text-warning-text",
  muted: "border line-2 bg-surface-3 text-muted-4"
};

const SIZE: Record<"sm" | "md", string> = {
  sm: "px-2 py-0.5 text-[10px]",
  md: "px-2.5 py-1 text-[11px]"
};

export function Badge({
  children,
  className = "",
  variant = "default",
  size = "md"
}: BadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full border",
        VARIANT[variant],
        SIZE[size],
        className
      ].filter(Boolean).join(" ")}
    >
      {children}
    </span>
  );
}