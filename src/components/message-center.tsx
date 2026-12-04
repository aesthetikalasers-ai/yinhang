"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Paperclip, X, MessageSquare } from "lucide-react";

export type Thread = {
  id: string;
  subject: string;
  participant: string;
  lastUpdate: string;
  unread: number;
  snippet: string;
};

export type MessageItem = {
  id: string;
  from: "supportAgent" | "client";
  author: string;
  initials: string;
  sentAt: string;
  body: string;
};

export function MessageCenter({
  threads,
  bodies,
  clientName,
  clientInitials,
  businessDate
}: {
  threads: Thread[];
  bodies: Record<string, MessageItem[]>;
  clientName: string;
  clientInitials: string;
  businessDate: string;
}) {
  const [threadList, setThreadList] = useState(threads);
  const [threadBodies, setThreadBodies] = useState(bodies);
  const [activeId, setActiveId] = useState(threads[0]?.id ?? "");
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const active = threadList.find((item) => item.id === activeId) ?? null;
  const messages = threadBodies[activeId] ?? [];
  const unreadTotal = threadList.reduce((sum, item) => sum + item.unread, 0);
  const canSend = draft.trim().length > 0 || attachment !== null;

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages.length, activeId]);

  const selectThread = (id: string) => {
    setActiveId(id);
    setDraft("");
    setAttachment(null);
    setThreadList((current) =>
      current.map((item) => (item.id === id ? { ...item, unread: 0 } : item))
    );
  };

  const send = () => {
    if (!canSend || !active) return;
    const text = draft.trim() || `Attachment sent: ${attachment}`;
    const time = new Date().toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    });
    const entry: MessageItem = {
      id: `${active.id}-${Date.now()}`,
      from: "client",
      author: clientName,
      initials: clientInitials,
      sentAt: `${businessDate} · ${time}`,
      body: text
    };
    setThreadBodies((current) => ({ ...current, [active.id]: [...(current[active.id] ?? []), entry] }));
    setThreadList((current) =>
      current.map((item) =>
        item.id === active.id ? { ...item, lastUpdate: businessDate, snippet: text } : item
      )
    );
    setDraft("");
    setAttachment(null);
  };

  if (!active) {
    return (
      <div className="messages-layout">
        <section className="panel thread-list-panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Conversations</h2>
              <p className="section-caption">0 active threads</p>
            </div>
          </div>
          <div className="module-empty">
            <span className="empty-icon"><MessageSquare size={18} aria-hidden="true" /></span>
            <p className="empty-title">No secure messages yet</p>
            <p className="empty-copy">
              A conversation appears here once your relationship team opens one.
            </p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="messages-layout">
      <section className="panel thread-list-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Conversations</h2>
            <p className="section-caption">
              {threadList.length} active threads · {unreadTotal} unread
            </p>
          </div>
        </div>
        <ul className="thread-list">
          {threadList.map((thread) => {
            const isActive = thread.id === active.id;
            return (
              <li key={thread.id} className={isActive ? "active" : undefined}>
                <button
                  type="button"
                  className="thread-select"
                  aria-current={isActive ? "true" : undefined}
                  onClick={() => selectThread(thread.id)}
                >
                  <span className="avatar small">
                    {thread.participant.split(" ").map((part) => part[0]).join("")}
                  </span>
                  <span className="thread-body">
                    <strong>{thread.subject}</strong>
                    <small>{thread.participant} · {thread.lastUpdate}</small>
                    <p>{thread.snippet}</p>
                  </span>
                  {thread.unread > 0 && <span className="thread-badge">{thread.unread}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="panel thread-detail-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">{active.subject}</h2>
            <p className="section-caption">With {active.participant} · relationship manager</p>
          </div>
          <span className="panel-note">{active.lastUpdate}</span>
        </div>
        <div className="message-thread" ref={scrollRef}>
          {messages.map((message) => (
            <article key={message.id} className={`message-bubble from-${message.from}`}>
              <header>
                <span className="avatar tiny">{message.initials}</span>
                <strong>{message.author}</strong>
                <small>{message.sentAt}</small>
              </header>
              <p>{message.body}</p>
            </article>
          ))}
        </div>
        <div className="message-composer">
          {attachment && (
            <span className="composer-attachment">
              <Paperclip size={11} aria-hidden="true" />
              {attachment}
              <button type="button" onClick={() => setAttachment(null)} aria-label="Remove attachment">
                <X size={11} aria-hidden="true" />
              </button>
            </span>
          )}
          <input
            ref={fileRef}
            type="file"
            className="visually-hidden-input"
            aria-label="Attach a document"
            onChange={(event) => setAttachment(event.target.files?.[0]?.name ?? null)}
          />
          <label className="composer-input">
            <input
              aria-label="Write a message"
              placeholder="Write a secure message…"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  send();
                }
              }}
            />
            <button type="button" aria-label="Attach file" onClick={() => fileRef.current?.click()}>
              <Paperclip size={15} aria-hidden="true" />
            </button>
          </label>
          <button className="primary-action" type="button" onClick={send} disabled={!canSend}>
            <Send size={14} aria-hidden="true" /> Send
          </button>
        </div>
      </section>
    </div>
  );
}
