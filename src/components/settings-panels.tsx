"use client";

import { useState } from "react";
import { Bell, ShieldCheck, Globe, Lock, Smartphone, Check } from "lucide-react";

export type PreferenceRow = { label: string; value: string; icon: "bell" | "globe" };
export type SecurityRow = { label: string; value: string; action: string; detail: string; note: string };
export type SessionLine = { label: string; value: string };
export type SessionRow = { id: string; device: string; lines: SessionLine[]; current: boolean };

const ICONS = { bell: Bell, globe: Globe } as const;

/**
 * Delivery/display settings are maintained by the relationship team, so this
 * panel reports the current values instead of offering an edit control that
 * would not persist. The preference form next to it handles the two settings
 * the client can change on their own.
 */
export function PreferencesPanel({
  preferences,
  heading = "Delivery and display",
  caption = "How information is delivered to you",
  footnote
}: {
  preferences: PreferenceRow[];
  heading?: string;
  caption?: string;
  footnote?: string;
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">{heading}</h2>
          <p className="section-caption">{caption}</p>
        </div>
        <Bell size={16} className="muted-icon" aria-hidden="true" />
      </div>
      <ul className="setting-rows">
        {preferences.map((row) => {
          const Icon = ICONS[row.icon];
          return (
            <li key={row.label}>
              <span className="setting-icon"><Icon size={14} aria-hidden="true" /></span>
              <div className="setting-body">
                <strong>{row.label}</strong>
                <small>{row.value}</small>
              </div>
            </li>
          );
        })}
      </ul>
      {footnote && <p className="settings-footnote">{footnote}</p>}
    </section>
  );
}

export function SecurityPanel({
  security,
  heading = "Security",
  caption = "Sign-in protection for this account"
}: {
  security: SecurityRow[];
  heading?: string;
  caption?: string;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">{heading}</h2>
          <p className="section-caption">{caption}</p>
        </div>
        <ShieldCheck size={16} className="muted-icon" aria-hidden="true" />
      </div>
      <ul className="setting-rows">
        {security.map((row) => (
          <li key={row.label} className="setting-row-item">
            <div className="setting-row-main">
              <span className="setting-icon"><Lock size={14} aria-hidden="true" /></span>
              <div className="setting-body">
                <strong>{row.label}</strong>
                <small>{row.value}</small>
              </div>
              <button
                className="row-action"
                type="button"
                aria-expanded={expanded === row.label}
                onClick={() => setExpanded(expanded === row.label ? null : row.label)}
              >
                {row.action}
              </button>
            </div>
            {expanded === row.label && (
              <div className="setting-detail">
                <p>{row.detail}</p>
                <p className="setting-note">{row.note}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SessionsPanel({
  sessions,
  heading = "Active sessions",
  caption = "Devices currently signed in",
  currentLabel = "This device",
  signOutLabel = "Sign out",
  signOutAction,
  footnote
}: {
  sessions: SessionRow[];
  heading?: string;
  caption?: string;
  currentLabel?: string;
  signOutLabel?: string;
  /** Server action that revokes the posted `sessionId`. */
  signOutAction?: (formData: FormData) => void | Promise<void>;
  footnote?: string;
}) {
  return (
    <section className="panel session-panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">{heading}</h2>
          <p className="section-caption">{caption}</p>
        </div>
        <Smartphone size={16} className="muted-icon" aria-hidden="true" />
      </div>
      <ul className="session-list">
        {sessions.map((session) => (
          <li key={session.id}>
            <span className="session-device"><Smartphone size={15} aria-hidden="true" /></span>
            <div>
              <strong>{session.device}</strong>
              <div className="session-detail-grid">
                {session.lines.map((line) => (
                  <small key={line.label}>{line.label}: {line.value}</small>
                ))}
              </div>
            </div>
            {session.current ? (
              <span className="session-current"><Check size={12} aria-hidden="true" /> {currentLabel}</span>
            ) : signOutAction ? (
              <form action={signOutAction}>
                <input type="hidden" name="sessionId" value={session.id} />
                <button className="row-action" type="submit">{signOutLabel}</button>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
      {footnote && <p className="settings-footnote">{footnote}</p>}
    </section>
  );
}
