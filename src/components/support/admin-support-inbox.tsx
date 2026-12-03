"use client";

/* Attachment previews are inline data URLs: next/image cannot optimise them. */
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { FileText, MessageSquare, Search, Send } from "lucide-react";
import type { SupportMessage, SupportThread } from "@/lib/support/store";

function formatTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("zh-CN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

export function AdminSupportInbox({
  initialThreads,
  initialClientId,
  initialMessages
}: {
  initialThreads: SupportThread[];
  initialClientId: string | null;
  initialMessages: SupportMessage[];
}) {
  const [threads, setThreads] = useState(initialThreads);
  const [activeId, setActiveId] = useState(initialClientId ?? initialThreads[0]?.clientId ?? "");
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const active = threads.find((thread) => thread.clientId === activeId) ?? null;
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return threads;
    return threads.filter((thread) =>
      [thread.clientName, thread.clientNumber, thread.lastMessage]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    );
  }, [threads, query]);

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
    if (!activeId) return;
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
      setMessages(next);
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
        if (!stopped) setError("会话刷新失败。");
      }
    };

    const startPolling = () => {
      if (stopped || timer) return;
      void fetchOnce();
      timer = setInterval(() => void fetchOnce(), 4000);
    };

    setMessages([]);
    try {
      source = new EventSource(`/api/support/stream?clientId=${encodeURIComponent(activeId)}`);
      source.addEventListener("messages", (event) => {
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
      if (timer) clearInterval(timer);
      source?.close();
    };
  }, [activeId]);

  const selectThread = async (clientId: string) => {
    setActiveId(clientId);
    setError(null);
    try {
      const response = await fetch(`/api/support/messages?clientId=${encodeURIComponent(clientId)}`, {
        cache: "no-store"
      });
      if (!response.ok) throw new Error("FAILED");
      const data = (await response.json()) as { messages: SupportMessage[] };
      setMessages(data.messages);
      setThreads((current) =>
        current.map((thread) =>
          thread.clientId === clientId ? { ...thread, unreadForOperator: 0 } : thread
        )
      );
    } catch {
      setError("会话加载失败。");
    }
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !activeId) return;
    setSending(true);
    setError(null);
    try {
      const response = await fetch(`/api/support/messages?clientId=${encodeURIComponent(activeId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body })
      });
      if (!response.ok) throw new Error("FAILED");
      const data = (await response.json()) as { message: SupportMessage };
      setMessages((current) => [...current, data.message]);
      setDraft("");
    } catch {
      setError("回复发送失败，请重试。");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="support-admin">
      <section className="panel support-thread-list">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">会话列表</h2>
            <p className="section-caption">
              {threads.filter((thread) => thread.unreadForOperator > 0).length} 条待回复
            </p>
          </div>
        </div>
        <label className="module-search support-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label="搜索会话"
            placeholder="客户、客户号或消息内容"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <ul className="support-thread-items">
          {filtered.length === 0 ? (
            <li className="support-thread-empty">
              <MessageSquare size={16} aria-hidden="true" />
              <span>没有匹配的会话。</span>
            </li>
          ) : (
            filtered.map((thread) => (
              <li key={thread.clientId}>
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
                    <small>{thread.clientNumber}</small>
                    <span>{thread.lastMessage || "暂无消息"}</span>
                  </span>
                  <span className="support-thread-meta">
                    <time>{formatTime(thread.lastMessageAt)}</time>
                    {thread.unreadForOperator > 0 && (
                      <span className="thread-badge">{thread.unreadForOperator}</span>
                    )}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="panel support-admin-detail">
        {!active ? (
          <div className="module-empty">
            <span className="empty-icon"><MessageSquare size={18} aria-hidden="true" /></span>
            <p className="empty-title">请选择会话</p>
            <p className="empty-copy">选择客户后可查看历史消息并回复。</p>
          </div>
        ) : (
          <>
            <div className="panel-head support-head">
              <div className="support-identity">
                <span className="avatar support-avatar" aria-hidden="true">
                  {active.clientName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <h2 className="panel-title">{active.clientName}</h2>
                  <p className="section-caption">{active.clientNumber}</p>
                </div>
              </div>
              <span className="support-reply-note">
                {active.unreadForOperator > 0 ? `${active.unreadForOperator} 条待回复` : "暂无待回复"}
              </span>
            </div>

            <div className="support-thread" role="log" aria-live="polite">
              {messages.length === 0 ? (
                <div className="module-empty support-empty">
                  <span className="empty-icon"><MessageSquare size={18} aria-hidden="true" /></span>
                  <p className="empty-title">暂无消息</p>
                  <p className="empty-copy">在下方发送第一条消息，客户将在门户中看到。</p>
                </div>
              ) : (
                messages.map((message) => (
                  <article
                    key={message.id}
                    className={`support-bubble ${message.role === "operator" ? "from-client" : "from-operator"}`}
                  >
                    <header>
                      <strong>{message.role === "operator" ? "我" : message.authorName}</strong>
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
                      <small className="support-bubble-context">客户所在页面：{message.contextLabel}</small>
                    )}
                  </article>
                ))
              )}
              <div ref={bottomRef} />
            </div>

            {error && <p className="form-error support-error" role="alert">{error}</p>}

            <form className="support-composer" onSubmit={send}>
              <label className="visually-hidden" htmlFor="admin-support-draft">回复客户</label>
              <textarea
                id="admin-support-draft"
                rows={2}
                maxLength={4000}
                placeholder="输入回复…"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send(event);
                  }
                }}
              />
              <button className="primary-action" type="submit" disabled={sending || !draft.trim()}>
                <Send size={14} aria-hidden="true" /> {sending ? "发送中…" : "发送回复"}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
