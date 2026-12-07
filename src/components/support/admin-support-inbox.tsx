"use client";

/* Attachment previews are inline data URLs: next/image cannot optimise them. */
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { FileText, MessageSquare, Paperclip, Search, Send, X } from "lucide-react";
import type { SupportAttachment, SupportMessage, SupportThread } from "@/lib/support/store";
import {
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
  isAllowedAttachmentType
} from "@/lib/support/limits";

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
  const [threads, setThreads] = useState(initialThreads);
  const [activeId, setActiveId] = useState(initialClientId ?? initialThreads[0]?.clientId ?? "");
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  // A lead starts on their own book when they carry clients; an agent's list is
  // already scoped by the server, so there is nothing to widen.
  const [scope, setScope] = useState<"mine" | "all">(
    canViewAll && viewerName && initialThreads.some((thread) => thread.supportAgent === viewerName)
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
  }, [threads, query, agentFilter, scope, viewerName, canViewAll]);

  // For a support lead browsing the whole desk, show one section per agent so
  // the book each colleague carries is visible at a glance. A search or an
  // explicit agent filter falls back to a flat list.
  const grouped = useMemo(() => {
    if (!canViewAll || agentFilter !== "all" || query) return null;
    const map = new Map<string, SupportThread[]>();
    for (const thread of filtered) {
      const key = thread.supportAgent ?? "未分配";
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
          setAttachError(`最多 ${MAX_ATTACHMENTS} 个附件`);
          break;
        }
        if (!isAllowedAttachmentType(file.type)) {
          setAttachError(`${file.name}：仅支持 PNG、JPG、WebP、GIF 或 PDF`);
          continue;
        }
        if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
          setAttachError(`${file.name}：超过 ${MAX_MB} MB`);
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
      setAttachError("附件上传失败，请重试。");
    } finally {
      setAttachBusy(false);
    }
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const body = draft.trim();
    if (!activeId) return;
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
      setMessages((current) => [...current, data.message]);
      setDraft("");
      setPending([]);
      setAttachError(null);
    } catch {
      setError("回复发送失败，请重试。");
    } finally {
      setSending(false);
    }
  };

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
        <small>{thread.clientNumber} · 专属客服：{thread.supportAgent ?? "未分配"}</small>
        <span>{thread.lastMessage || "暂无消息"}</span>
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
    <div className="support-admin">
      <section className="panel support-thread-list">
        <div className="panel-head">
          <div>
            <h2 className="display-h3">会话列表</h2>
            <p className="caption">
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
        {canViewAll && (
          <label className="support-agent-filter">
            <span className="visually-hidden">按专属客服筛选</span>
            <select value={agentFilter} onChange={(event) => setAgentFilter(event.target.value)}>
              <option value="all">全部专属客服</option>
              {agentNames.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
              <option value="unassigned">未分配</option>
            </select>
          </label>
        )}
        {canViewAll && viewerName && (
          <div className="support-scope-toggle" role="group" aria-label="会话范围">
            <button
              type="button"
              className={scope === "mine" ? "active" : undefined}
              aria-pressed={scope === "mine"}
              onClick={() => setScope("mine")}
            >
              我的客户
            </button>
            <button
              type="button"
              className={scope === "all" ? "active" : undefined}
              aria-pressed={scope === "all"}
              onClick={() => setScope("all")}
            >
              全部客户
            </button>
          </div>
        )}
        <ul className="support-thread-items">
          {filtered.length === 0 ? (
            <li className="support-thread-empty">
              <MessageSquare size={16} aria-hidden="true" />
              <span>
                {canViewAll
                  ? "没有匹配的会话。"
                  : "当前账号还没有分配客户；请联系客服主管在「专属客服」页分配。"}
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
                  <h2 className="display-h3">{active.clientName}</h2>
                  <p className="caption">{active.clientNumber} · 专属客服：{active.supportAgent ?? "未分配"}</p>
                </div>
              </div>
              <div className="support-head-actions">
                <Link className="row-action" href={`/admin/clients/${active.clientId}`}>客户资料</Link>
                <Link
                  className="row-action"
                  href={`/admin/support-agents?agent=${encodeURIComponent(active.supportAgent ?? "__unassigned")}`}
                >
                  专属客服
                </Link>
                <span className="support-reply-note">
                  {active.unreadForOperator > 0 ? `${active.unreadForOperator} 条待回复` : "暂无待回复"}
                </span>
              </div>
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
                      aria-label={`移除 ${file.name}`}
                      onClick={() => setPending((current) => current.filter((item) => item.id !== file.id))}
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <form className="support-composer" onSubmit={send}>
              <label className="visually-hidden" htmlFor="admin-support-draft">回复客户</label>
              <input
                ref={fileInputRef}
                className="attach-input"
                type="file"
                accept={ATTACH_ACCEPT}
                multiple
                onChange={addFiles}
                tabIndex={-1}
              />
              <button
                className="attach-button"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="添加图片或文件"
                title="添加图片或文件"
                disabled={attachBusy || pending.length >= MAX_ATTACHMENTS}
              >
                <Paperclip size={14} aria-hidden="true" />
              </button>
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
              <button
                className="primary-action"
                type="submit"
                disabled={sending || attachBusy || (!draft.trim() && pending.length === 0)}
              >
                <Send size={14} aria-hidden="true" /> {sending ? "发送中…" : "发送回复"}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
