"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Bell, Info, ShieldAlert, X } from "lucide-react";
import { acknowledgeNotice } from "@/lib/notification/actions";

export type ClientNotice = {
  id: string;
  title: string;
  body: string;
  level: "info" | "warning" | "critical";
  createdAt: string;
};

export type NoticeLabels = {
  info: string;
  warning: string;
  critical: string;
  dismiss: string;
};

const LEVEL_ICON = {
  info: Info,
  warning: AlertTriangle,
  critical: ShieldAlert
} as const;

/**
 * Unread notices as a compact stack at the top of the workspace.
 *
 * These used to replace the whole page behind a full-screen overlay, so the
 * first thing a new client met was a blocking card — and on a phone that is the
 * entire viewport. The banner keeps the page usable: it sits above the content,
 * wraps on narrow screens, and each notice is dismissed on its own.
 */
export function NoticeBanner({
  notices,
  labels
}: {
  notices: ClientNotice[];
  labels: NoticeLabels;
}) {
  const [handled, setHandled] = useState<string[]>([]);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const visible = notices.filter((notice) => !handled.includes(notice.id));
  if (visible.length === 0) return null;

  const dismiss = (id: string) => {
    setPendingId(id);
    startTransition(async () => {
      await acknowledgeNotice(id);
      setHandled((current) => [...current, id]);
      setPendingId(null);
    });
  };

  return (
    <section className="notice-stack" aria-label={labels.info}>
      {visible.map((notice) => {
        const Icon = LEVEL_ICON[notice.level] ?? Bell;
        const levelLabel =
          notice.level === "critical"
            ? labels.critical
            : notice.level === "warning"
              ? labels.warning
              : labels.info;

        return (
          <article key={notice.id} className={`notice-item level-${notice.level}`}>
            <span className="notice-item-icon" aria-hidden="true">
              <Icon size={16} />
            </span>
            <div className="notice-item-body">
              <p className="notice-item-meta">
                {levelLabel} · {notice.createdAt}
              </p>
              <h2 className="notice-item-title">{notice.title}</h2>
              <p className="notice-item-text">{notice.body}</p>
            </div>
            <button
              type="button"
              className="notice-item-close"
              onClick={() => dismiss(notice.id)}
              disabled={pendingId === notice.id}
              aria-label={labels.dismiss}
            >
              <X size={14} aria-hidden="true" />
              <span>{labels.dismiss}</span>
            </button>
          </article>
        );
      })}
    </section>
  );
}