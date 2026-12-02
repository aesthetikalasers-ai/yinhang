"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, ShieldCheck, Globe, Lock, Smartphone, Check, Pencil } from "lucide-react";

export type PreferenceRow = { label: string; value: string; icon: "bell" | "globe" };
export type SecurityRow = { label: string; value: string; action: string };
export type SessionRow = { id: string; device: string; detail: string; current: boolean };

const ICONS = { bell: Bell, globe: Globe } as const;

const OPTIONS: Record<string, string[]> = {
  "Statement delivery": ["Portal inbox and email", "Portal inbox only", "Email only"],
  Language: ["English (UK)", "English (US)", "中文（简体）"],
  "Base currency": ["USD", "EUR", "CHF", "GBP"],
  "Time zone": ["Asia/Singapore", "Europe/Zurich", "Europe/London", "America/New_York"]
};

export function PreferencesPanel({ preferences }: { preferences: PreferenceRow[] }) {
  const [rows, setRows] = useState(preferences);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState("");

  const startEdit = (row: PreferenceRow) => {
    setEditing(row.label);
    setDraft(row.value);
    setSaved("");
  };

  const cancel = () => {
    setEditing(null);
    setDraft("");
  };

  const save = (label: string) => {
    setRows((current) => current.map((row) => (row.label === label ? { ...row, value: draft } : row)));
    setEditing(null);
    setSaved(label);
  };

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Preferences</h2>
          <p className="section-caption">How information is delivered to you</p>
        </div>
        <Bell size={16} className="muted-icon" aria-hidden="true" />
      </div>
      <ul className="setting-rows">
        {rows.map((row) => {
          const Icon = ICONS[row.icon];
          const isEditing = editing === row.label;
          const options = OPTIONS[row.label] ?? [];
          return (
            <li key={row.label} className={isEditing ? "editing" : undefined}>
              <span className="setting-icon"><Icon size={14} aria-hidden="true" /></span>
              <div className="setting-body">
                <strong>{row.label}</strong>
                {isEditing ? (
                  <select
                    className="setting-select"
                    aria-label={`${row.label} value`}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                  >
                    {options.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                ) : (
                  <small>{row.value}</small>
                )}
              </div>
              {isEditing ? (
                <div className="setting-actions">
                  <button className="row-action" type="button" onClick={() => save(row.label)}>Save</button>
                  <button className="row-action muted" type="button" onClick={cancel}>Cancel</button>
                </div>
              ) : (
                <button className="row-action" type="button" onClick={() => startEdit(row)}>
                  <Pencil size={11} aria-hidden="true" /> Edit
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {saved && <p className="inline-notice" role="status">{saved} updated.</p>}
    </section>
  );
}


export function SecurityPanel({ security }: { security: SecurityRow[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Security</h2>
          <p className="section-caption">Access controls for your account</p>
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
                <p>
                  Changes to {row.label.toLowerCase()} are verified by your relationship team before they take
                  effect. Send a secure message and we will confirm the next step with you.
                </p>
                <p className="setting-note">Contact your relationship manager to make this change.</p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SessionsPanel({ sessions }: { sessions: SessionRow[] }) {
  const [items, setItems] = useState(sessions);
  const [notice, setNotice] = useState("");

  const signOut = (session: SessionRow) => {
    setItems((current) => current.filter((item) => item.id !== session.id));
    setNotice(`${session.device} signed out.`);
  };

  return (
    <section className="panel session-panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Active sessions</h2>
          <p className="section-caption">Devices currently signed in</p>
        </div>
        <Smartphone size={16} className="muted-icon" aria-hidden="true" />
      </div>
      <ul className="session-list">
        {items.map((session) => (
          <li key={session.id}>
            <span className="session-device"><Smartphone size={15} aria-hidden="true" /></span>
            <div>
              <strong>{session.device}</strong>
              <small>{session.detail}</small>
            </div>
            {session.current ? (
              <span className="session-current"><Check size={12} aria-hidden="true" /> This device</span>
            ) : (
              <button className="row-action" type="button" onClick={() => signOut(session)}>Sign out</button>
            )}
          </li>
        ))}
      </ul>
      {notice && <p className="inline-notice" role="status">{notice}</p>}
    </section>
  );
}
