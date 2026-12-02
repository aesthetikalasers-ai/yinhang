"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, Bell, Info, ShieldAlert } from "lucide-react";
import { acknowledgeNotice } from "@/lib/notification/actions";

export type ClientNotice = {
  id: string;
  title: string;
  body: string;
  level: "info" | "warning" | "critical";
  createdAt: string;
};

const LEVEL_META = {
  info: { icon: Info, eyebrow: "Information" },
  warning: { icon: AlertTriangle, eyebrow: "Important" },
  critical: { icon: ShieldAlert, eyebrow: "Action required" }
} as const;

/**
 * Blocks the workspace until the client acknowledges each unread notice.
 * Rendered in place of the page content, so nothing behind it is reachable —
 * the dialog needs no focus trap as long as the page stays unmounted.
 */
export function NoticeDialog({ notices }: { notices: ClientNotice[] }) {
  const [index, setIndex] = useState(0);
  const [pending, startTransition] = useTransition();
  const confirmRef = useRef<HTMLButtonElement>(null);

  const current = notices[index];

  useEffect(() => {
    if (current) confirmRef.current?.focus();
  }, [current]);

  useEffect(() => {
    if (!current) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current]);

  if (!current) return null;

  const meta = LEVEL_META[current.level] ?? LEVEL_META.info;
  const Icon = meta.icon;
  const remaining = notices.length - index;

  const acknowledge = () => {
    startTransition(async () => {
      await acknowledgeNotice(current.id);
      setIndex((value) => value + 1);
    });
  };

  return (
    <div
      className={`notice-overlay level-${current.level}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="notice-title"
      aria-describedby="notice-body"
    >
      <div className="notice-card">
        <span className="notice-badge"><Icon size={20} aria-hidden="true" /></span>
        <div className="eyebrow">
          {meta.eyebrow} · {current.createdAt}
        </div>
        <h2 id="notice-title" className="notice-title">{current.title}</h2>
        <p id="notice-body" className="notice-body">{current.body}</p>
        <div className="notice-foot">
          <button
            ref={confirmRef}
            type="button"
            className="primary-action"
            onClick={acknowledge}
            disabled={pending}
          >
            <Bell size={14} aria-hidden="true" />
            {pending ? "Saving…" : "I understand"}
          </button>
          {remaining > 1 && (
            <span className="notice-count">{remaining - 1} more waiting</span>
          )}
        </div>
      </div>
    </div>
  );
}