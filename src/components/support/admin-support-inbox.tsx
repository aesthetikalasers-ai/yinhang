"use client";

/* Attachment previews are inline data URLs: next/image cannot optimise them. */
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { LoginHelp } from "./login-help";
import { FileText, MessageSquare, Paperclip, Search, Send, X } from "lucide-react";
import type { SupportAttachment, SupportMessage, SupportThread } from "@/lib/support/store";
import {
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
  isAllowedAttachmentType
} from "@/lib/support/limits";

type DeskView = "assigned" | "unassigned" | "guests";

function inView(thread: SupportThread, view: DeskView) {
  return view === "assigned" ? Boolean(thread.supportAgent) : view === "unassigned" && !thread.supportAgent;
}

const ATTACH_ACCEPT = "image/png,image/jpeg,image/webp,image/gif,application/pdf";
const MAX_MB = Math.round(MAX_ATTACHMENT_BYTES / (1024 * 1024));

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("READ_FAILED"));
    reader.readAsDataURL(file);
  });
}

function formatTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

export function AdminSupportInbox({
  initialThreads,
  initialClientId,
  initialMessages,
  viewerName,
  canViewAll = false
}: {
  initialThreads: SupportThread[];
  initialClientId: string | null;
  initialMessages: SupportMessage[];
  /** Display name of the signed-in operator, used to default to their own clients. */
  viewerName?: string;
  /** True for a support lead, who can switch from their own book to the whole desk. */
  canViewAll?: boolean;
}) {
  const [view, setView] = useState<DeskView>(() => {
    const initial = initialThreads.find(thread => thread.clientId === initialClientId);
    return initial && !initial.supportAgent ? "unassigned" : "assigned";
  });
  const [guestPending, setGuestPending] = useState(0);
  const [threads, setThreads] = useState(initialThreads);
  const [activeId, setActiveId] = useState(initialClientId ?? initialThreads[0]?.clientId ?? "");
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  // A lead starts on their own book when they carry clients; an agent's list is
  // already scoped by the server, so there is nothing to widen.
  const [scope, setScope] = useState<"mine" | "all">(
    canViewAll && viewerName && initialThreads.some((thread) => thread.clientId === initialClientId && thread.supportAgent === viewerName)
      ? "mine"
      : "all"
  );
  const [agentFilter, setAgentFilter] = useState("all");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<SupportAttachment[]>([]);
  const [attachBusy, setAttachBusy] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const active = threads.find((thread) => thread.clientId === activeId) ?? null;
  const agentNames = useMemo(
    () =>
      [...new Set(threads.map((thread) => thread.supportAgent).filter((name): name is string => Boolean(name)))].sort(
        (a, b) => a.localeCompare(b)
      ),
    [threads]
  );
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return threads.filter((thread) => {
      if (canViewAll && !inView(thread, view)) return false;
      if (scope === "mine" && canViewAll && viewerName && thread.supportAgent !== viewerName) return false;
      if (agentFilter === "unassigned" && thread.supportAgent) return false;
      if (agentFilter !== "all" && agentFilter !== "unassigned" && thread.supportAgent !== agentFilter) {
        return false;
      }
      if (!needle) return true;
      return [thread.clientName, thread.clientNumber, thread.supportAgent ?? "", thread.lastMessage]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [threads, query, agentFilter, scope, viewerName, canViewAll, view]);

  // For a support lead browsing the whole desk, show one section per agent so
  // the book each colleague carries is visible at a glance. A search or an
  // explicit agent filter falls back to a flat list.
  const grouped = useMemo(() => {
    if (!canViewAll || agentFilter !== "all" || query) return null;
    const map = new Map<string, SupportThread[]>();
    for (const thread of filtered) {
      const key = thread.supportAgent ?? "Unassigned";
      map.set(key, [...(map.get(key) ?? []), thread]);
    }
    return [...map.entries()].sort(
      (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])
    );
  }, [filtered, canViewAll, agentFilter, query]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  useEffect(() => {
    let stopped = false;
    const load = async () => {
      try {
        const response = await fetch("/api/support/threads", { cache: "no-store" });
        if (!response.ok) throw new Error("FAILED");
        const data = (await response.json()) as { threads: SupportThread[] };
        if (!stopped) setThreads(data.threads);
      } catch {
        // Keep the last known list; the active thread has its own retry loop.
      }
    };
    const timer = setInterval(() => void load(), 5000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!activeId || view === "guests") return;
    let stopped = false;
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    const markRead = () => {
      if (document.visibilityState !== "visible" || !document.hasFocus()) return;
      void fetch(`/api/support/read?clientId=${encodeURIComponent(activeId)}`, {
        method: "POST",
        cache: "no-store"
      }).catch(() => undefined);
    };

    const apply = (next: SupportMessage[]) => {
      if (stopped) return;
      setMessages(current => current.length > next.length ? current : next);
      setError(null);
      markRead();
    };

    const fetchOnce = async () => {
      try {
        const response = await fetch(`/api/support/messages?clientId=${encodeURIComponent(activeId)}`, {
          cache: "no-store"
        });
        if (!response.ok) throw new Error("FAILED");
        const data = (await response.json()) as { messages: SupportMessage[] };
        apply(data.messages);
      } catch {
        if (!stopped) setError("Could not refresh the conversation.");
      }
    };

    const startPolling = () => {
      if (stopped || timer) return;
      source?.close();
      void fetchOnce();
      timer = setInterval(() => void fetchOnce(), 4000);
    };

    void fetchOnce();
    const watchdog = setTimeout(startPolling, 8000);
    try {
      source = new EventSource(`/api/support/stream?clientId=${encodeURIComponent(activeId)}`);
      source.addEventListener("messages", (event) => {
        clearTimeout(watchdog);
        try {
          const data = JSON.parse((event as MessageEvent).data) as { messages: SupportMessage[] };
          apply(data.messages);
        } catch {
          // Ignore a malformed frame.
        }
      });
      source.onerror = () => {
        source?.close();
        source = null;
        startPolling();
      };
    } catch {
      startPolling();
    }

    return () => {
      stopped = true;
      clearTimeout(watchdog);
      if (timer) clearInterval(timer);
      source?.close();
    };
  }, [activeId, view]);

  const selectThread = (clientId: string) => {
    if (clientId === activeId || sending || attachBusy) return;
    setActiveId(clientId);
    setMessages([]);
    setDraft("");
    setPending([]);
    setAttachError(null);
    setError(null);
  };

  const addFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0 || !activeId) return;

    setAttachError(null);
    setAttachBusy(true);
    const accepted: SupportAttachment[] = [];
    try {
      for (const file of files) {
        if (pending.length + accepted.length >= MAX_ATTACHMENTS) {
          setAttachError(`Up to ${MAX_ATTACHMENTS} attachments per message.`);
          break;
        }
        if (!isAllowedAttachmentType(file.type)) {
          setAttachError(`${file.name}: choose PNG, JPG, WebP, GIF or PDF.`);
          continue;
        }
        if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
          setAttachError(`${file.name}: file exceeds ${MAX_MB} MB.`);
          continue;
        }

        const form = new FormData();
        form.append("file", file);
        const response = await fetch(
          `/api/support/attachments?clientId=${encodeURIComponent(activeId)}`,
          { method: "POST", body: form }
        );

        if (response.ok) {
          const payload = (await response.json()) as { attachment: SupportAttachment };
          accepted.push(payload.attachment);
          continue;
        }
        // No object storage on this deployment: carry the file inline instead.
        if (response.status === 503) {
          accepted.push({
            id: `${Date.now()}-${accepted.length}`,
            name: file.name.slice(0, 120),
            type: file.type,
            size: file.size,
            data: await readAsDataUrl(file)
          });
          continue;
        }
        throw new Error("UPLOAD_FAILED");
      }
      setPending((current) => [...current, ...accepted].slice(0, MAX_ATTACHMENTS));
    } catch {
      setAttachError("Attachment upload failed. Please retry.");
    } finally {
      setAttachBusy(false);
    }
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const body = draft.trim();
    if (!activeId || sending || attachBusy) return;
    if (!body && pending.length === 0) return;
    setSending(true);
    setError(null);
    try {
      const attachments = pending.map((file) => ({
        id: file.id,
        name: file.name,
        type: file.type,
        size: file.size,
        ...(file.path ? { path: file.path } : { data: file.data ?? "" })
      }));
      const response = await fetch(`/api/support/messages?clientId=${encodeURIComponent(activeId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, attachments })
      });
      if (!response.ok) throw new Error("FAILED");
      const data = (await response.json()) as { message: SupportMessage };
      setMessages((current) => current.some(m => m.id === data.message.id) ? current : [...current, data.message]);
      setDraft("");
      setPending([]);
      setAttachError(null);
    } catch {
      setError("Message could not be sent. Please retry.");
    } finally {
      setSending(false);
    }
  };

  function changeView(next: DeskView) {
    if (next === view || sending || attachBusy) return;
    if (next !== "guests") {
      const first = threads.find(thread => inView(thread, next));
      selectThread(first?.clientId ?? "");
      setScope("all");
      setAgentFilter("all");
      setQuery("");
    }
    setView(next);
  }

  const views: { id: DeskView; label: string; count: number; countLabel: string }[] = [
    { id: "assigned", label: "Assigned customers", count: threads.filter(thread => thread.supportAgent && thread.unreadForOperator > 0).length, countLabel: "unread conversations" },
    { id: "unassigned", label: "Unassigned customers", count: threads.filter(thread => !thread.supportAgent && thread.unreadForOperator > 0).length, countLabel: "unread conversations" },
    { id: "guests", label: "Guest conversations", count: guestPending, countLabel: "awaiting reply" }
  ];

  const renderThread = (thread: SupportThread) => (
    <button
      type="button"
      className={thread.clientId === activeId ? "support-thread-item active" : "support-thread-item"}
      aria-current={thread.clientId === activeId ? "true" : undefined}
      onClick={() => void selectThread(thread.clientId)}
    >
      <span className="avatar small" aria-hidden="true">
        {thread.clientName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
      </span>
      <span className="support-thread-copy">
        <strong>{thread.clientName}</strong>
        <small>{thread.clientNumber} · Support agent: {thread.supportAgent ?? "Unassigned"}</small>
        <span>{thread.lastMessage || "No messages yet"}</span>
      </span>
      <span className="support-thread-meta">
        <time>{formatTime(thread.lastMessageAt)}</time>
        {thread.unreadForOperator > 0 && (
          <span className="thread-badge">{thread.unreadForOperator}</span>
        )}
      </span>
    </button>
  );

  return (
    <>
      {canViewAll && (
        <div className="support-desk-views" role="group" aria-label="Conversation categories">
          {views.map(option => (
            <button key={option.id} type="button" className="secondary-action large"
              aria-pressed={view === option.id} disabled={sending || attachBusy}
              onClick={() => changeView(option.id)}>
              {option.label}
              <span className="support-view-count" aria-label={option.count + " " + option.countLabel}>{option.count}</span>
            </button>
          ))}
        </div>
      )}
      <div hidden={view === "guests"}>
      <div className="support-admin">
      <section className="panel support-thread-list">
        <div className="panel-head">
          <div>
            <h2 className="display-h3">Conversations</h2>
            <p className="caption">
              {threads.filter(thread => (!canViewAll || inView(thread, view)) && thread.unreadForOperator > 0).length} unread conversations
            </p>
          </div>
        </div>
        <label className="module-search support-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search conversations"
            placeholder="Customer, client number or message"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {canViewAll && view === "assigned" && (
          <label className="support-agent-filter">
            <span className="visually-hidden">Filter by support agent</span>
            <select value={agentFilter} onChange={(event) => setAgentFilter(event.target.value)}>
              <option value="all">All support agents</option>
              {agentNames.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </label>
        )}
        {canViewAll && view === "assigned" && viewerName && (
          <div className="support-scope-toggle" role="group" aria-label="Assignment scope">
            <button
              type="button"
              className={scope === "mine" ? "active" : undefined}
              aria-pressed={scope === "mine"}
              onClick={() => setScope("mine")}
            >
              My customers
            </button>
            <button
              type="button"
              className={scope === "all" ? "active" : undefined}
              aria-pressed={scope === "all"}
              onClick={() => setScope("all")}
            >
              All assigned customers
            </button>
          </div>
        )}
        <ul className="support-thread-items">
          {filtered.length === 0 ? (
            <li className="support-thread-empty">
              <MessageSquare size={16} aria-hidden="true" />
              <span>
                {canViewAll
                  ? "No conversations match your filters."
                  : "You have no assigned customers. Ask a support supervisor to assign customers to you."}
              </span>
            </li>
          ) : grouped ? (
            grouped.flatMap(([agent, rows]) => [
              <li key={`group-${agent}`} className="support-thread-group">
                <span className="support-thread-group-name">{agent}</span>
                <span className="support-thread-group-count">{rows.length}</span>
              </li>,
              ...rows.map((thread) => (
                <li key={thread.clientId}>{renderThread(thread)}</li>
              ))
            ])
          ) : (
            filtered.map((thread) => (
              <li key={thread.clientId}>{renderThread(thread)}</li>
            ))
          )}
        </ul>
      </section>

      <section className="panel support-admin-detail">
        {!active ? (
          <div className="module-empty">
            <span className="empty-icon"><MessageSquare size={18} aria-hidden="true" /></span>
            <p className="empty-title">Select a conversation</p>
            <p className="empty-copy">Choose a customer to view and reply to messages.</p>
          </div>
        ) : (
          <>
            <div className="panel-head support-head">
              <div className="support-identity">
                <span className="avatar support-avatar" aria-hidden="true">
                  {active.clientName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <h2 className="display-h3">{active.clientName}</h2>
                  <p className="caption">{active.clientNumber} · Support agent: {active.supportAgent ?? "Unassigned"}</p>
                </div>
              </div>
              <div className="support-head-actions">
                <Link className="row-action" href={`/admin/clients/${active.clientId}`}>Customer profile</Link>
                <Link
                  className="row-action"
                  href={`/admin/support-agents?agent=${encodeURIComponent(active.supportAgent ?? "__unassigned")}`}
                >
                  Support agent
                </Link>
                <span className="support-reply-note">
                  {active.unreadForOperator > 0 ? `${active.unreadForOperator} unread` : "No unread messages"}
                </span>
              </div>
            </div>

            <div className="support-thread" role="log" aria-live="polite">
              {messages.length === 0 ? (
                <div className="module-empty support-empty">
                  <span className="empty-icon"><MessageSquare size={18} aria-hidden="true" /></span>
                  <p className="empty-title">No messages yet</p>
                  <p className="empty-copy">Send a message below. The customer will see it in their portal.</p>
                </div>
              ) : (
                messages.map((message) => (
                  <article
                    key={message.id}
                    className={`support-bubble ${message.role === "operator" ? "from-client" : "from-operator"}`}
                  >
                    <header>
                      <strong>{message.role === "operator" ? "You" : message.authorName}</strong>
                      <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                    </header>
                    {message.body ? <p>{message.body}</p> : null}
                    {message.attachments?.length > 0 && (
                      <div className="bubble-attachments">
                        {message.attachments.map((file) => (
                          <a
                            key={file.id}
                            className="bubble-attachment"
                            href={file.url ?? file.data ?? "#"}
                            download={file.name}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {file.type.startsWith("image/") ? (
                              <img src={file.url ?? file.data ?? ""} alt="" />
                            ) : (
                              <FileText size={18} aria-hidden="true" />
                            )}
                            <span>
                              {file.name}
                              <small>{Math.round(file.size / 1024)} KB</small>
                            </span>
                          </a>
                        ))}
                      </div>
                    )}
                    {message.contextLabel && message.role === "client" && (
                      <small className="support-bubble-context">Customer page: {message.contextLabel}</small>
                    )}
                  </article>
                ))
              )}
              <div ref={bottomRef} />
            </div>

            {error && <p className="form-error support-error" role="alert">{error}</p>}

            {attachError && <p className="form-error support-error" role="alert">{attachError}</p>}

            {pending.length > 0 && (
              <div className="bubble-attachments admin-attach-tray">
                {pending.map((file) => (
                  <span key={file.id} className="bubble-attachment">
                    {file.type.startsWith("image/") && file.data ? (
                      <img src={file.data} alt="" />
                    ) : (
                      <FileText size={18} aria-hidden="true" />
                    )}
                    <span>{file.name}</span>
                    <button
                      type="button"
                      className="attach-remove"
                      aria-label={`Remove ${file.name}`}
                      onClick={() => setPending((current) => current.filter((item) => item.id !== file.id))}
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <form className="support-composer" onSubmit={send}>
              <input
                ref={fileInputRef}
                className="attach-input"
                type="file"
                accept={ATTACH_ACCEPT}
                multiple
                onChange={addFiles}
                tabIndex={-1}
                aria-label="Attachment"
              />
              <button
                className="attach-button"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach a file"
                title="Attach a file"
                disabled={attachBusy || pending.length >= MAX_ATTACHMENTS}
              >
                <Paperclip size={14} aria-hidden="true" />
              </button>
              <textarea
                id="admin-support-draft"
                rows={2}
                maxLength={4000}
                placeholder="Write a reply…"
                aria-label="Reply to customer"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send(event);
                  }
                }}
              />
              <button
                className="primary-action"
                type="submit"
                disabled={sending || attachBusy || (!draft.trim() && pending.length === 0)}
              >
                <Send size={14} aria-hidden="true" /> {sending ? "Sending…" : "Send reply"}
              </button>
            </form>
          </>
        )}
      </section>
      </div>
      </div>
      {canViewAll && (
        <div hidden={view !== "guests"}>
          <LoginHelp desk visible={view === "guests"} onPendingChange={setGuestPending} />
        </div>
      )}
    </>
  );
}
