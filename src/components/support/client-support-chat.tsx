"use client";

/* Attachment previews are inline data URLs: next/image cannot optimise them. */
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { AlertCircle, Check, FileText, Loader2, MessageSquare, Paperclip, Send, Sparkles, X } from "lucide-react";
import { interpolate } from "@/lib/i18n/interpolate";
import type { SupportCopy } from "@/lib/i18n/support-copy";
import type { SupportAttachment, SupportMessage } from "@/lib/support/store";
import {
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
  formatFileSize,
  isAllowedAttachmentType
} from "@/lib/support/limits";

type DeliveryState = "sending" | "failed";

/** An attachment picked in this browser: local preview plus its uploaded path. */
type PendingAttachment = SupportAttachment & {
  /** Local data URL, only used to show the thumbnail while composing. */
  preview?: string;
  uploading?: boolean;
};

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,application/pdf";
const MAX_MB = Math.round(MAX_ATTACHMENT_BYTES / (1024 * 1024));

function formatTime(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const tag = locale === "zh" ? "zh-CN" : locale === "ja" ? "ja-JP" : locale === "es" ? "es-ES" : "en-GB";
  return new Intl.DateTimeFormat(tag, { hour: "2-digit", minute: "2-digit" }).format(date);
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("READ_FAILED"));
    reader.readAsDataURL(file);
  });
}

function AttachmentList({ files }: { files: SupportAttachment[] }) {
  return (
    <div className="bubble-attachments">
      {files.map((file) => (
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
            <small>{formatFileSize(file.size)}</small>
          </span>
        </a>
      ))}
    </div>
  );
}

export function ClientSupportChat({
  initialMessages,
  clientName,
  supportAgent = null,
  supportAgentInitials = "CS",
  contextPath,
  contextLabel,
  locale,
  copy,
  attachmentsEnabled = false
}: {
  initialMessages: SupportMessage[];
  clientName: string;
  /** Dedicated support agent assigned to this client, when one exists. */
  supportAgent?: string | null;
  supportAgentInitials?: string;
  clientNumber: string;
  contextPath: string;
  contextLabel: string;
  locale: string;
  copy: SupportCopy;
  /** False when object storage is not configured; the control is then hidden. */
  attachmentsEnabled?: boolean;
}) {
  const [messages, setMessages] = useState<SupportMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<Record<string, DeliveryState>>({});
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef<HTMLTextAreaElement>(null);

  const unread = useMemo(
    () => messages.filter((message) => message.role === "operator" && !message.readByClientAt).length,
    [messages]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  // Poll until the stream is available; the operator may reply at any time.
  useEffect(() => {
    let stopped = false;
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    // A single failed poll is usually a cold start or a dropped connection;
    // showing a red banner straight away makes a healthy thread look broken.
    let failures = 0;

    const markRead = () => {
      // Acknowledge only while the conversation is on screen; a tab left in the
      // background must keep its unread badge.
      if (document.visibilityState !== "visible" || !document.hasFocus()) return;
      void fetch("/api/support/read", { method: "POST", cache: "no-store" }).catch(() => undefined);
    };

    const apply = (next: SupportMessage[]) => {
      if (stopped) return;
      failures = 0;
      setMessages(next);
      setError(null);
      markRead();
    };

    window.addEventListener("focus", markRead);

    const fetchOnce = async () => {
      if (stopped) return;
      try {
        const response = await fetch("/api/support/messages", { cache: "no-store" });
        if (!response.ok) throw new Error("FAILED");
        const data = (await response.json()) as { messages: SupportMessage[] };
        apply(data.messages);
      } catch {
        failures += 1;
        if (!stopped && failures >= 3) setError(copy.error);
      }
    };

    const startPolling = () => {
      if (stopped || timer) return;
      void fetchOnce();
      timer = setInterval(() => {
        void fetchOnce();
      }, 4000);
    };

    try {
      source = new EventSource("/api/support/stream");
      source.addEventListener("messages", (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as { messages: SupportMessage[] };
          apply(data.messages);
        } catch {
          // Ignore a malformed frame; the next tick retries.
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

    const fallback = setTimeout(() => {
      if (!source && !timer) startPolling();
    }, 2500);

    return () => {
      stopped = true;
      clearTimeout(fallback);
      if (timer) clearInterval(timer);
      source?.close();
      window.removeEventListener("focus", markRead);
    };
  }, [copy.error, retryKey]);

  const deliver = async (body: string, temporaryId?: string, files: SupportAttachment[] = []) => {
    const text = body.trim();
    if (!text && files.length === 0) return;

    // Only the stored descriptors travel; previews stay in the browser.
    const payloadFiles = files.map((file) => ({
      id: file.id,
      name: file.name,
      type: file.type,
      size: file.size,
      ...(file.path ? { path: file.path } : { data: file.data ?? "" })
    }));

    const tempId = temporaryId ?? `temp-${Date.now()}`;
    const temporary: SupportMessage = {
      id: tempId,
      clientId: "",
      role: "client",
      authorId: "",
      authorName: clientName,
      body: text,
      createdAt: new Date().toISOString(),
      contextPath,
      contextLabel,
      attachments: payloadFiles,
      readByClientAt: new Date().toISOString(),
      readByOperatorAt: null
    };

    if (!temporaryId) setMessages((current) => [...current, temporary]);
    setDelivery((current) => ({ ...current, [tempId]: "sending" }));
    setError(null);

    try {
      const response = await fetch("/api/support/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text, contextPath, contextLabel, attachments: payloadFiles })
      });
      if (!response.ok) throw new Error("FAILED");
      const data = (await response.json()) as { message: SupportMessage };
      setMessages((current) => current.map((message) => (message.id === tempId ? data.message : message)));
      setDelivery((current) => {
        const next = { ...current };
        delete next[tempId];
        return next;
      });
      if (!temporaryId) {
        setDraft("");
        setAttachments([]);
      }
    } catch {
      setDelivery((current) => ({ ...current, [tempId]: "failed" }));
      setError(copy.failed);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void deliver(draft, undefined, readyAttachments);
  };

  const addFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    setAttachError(null);
    const accepted: PendingAttachment[] = [];

    for (const file of files) {
      if (attachments.length + accepted.length >= MAX_ATTACHMENTS) {
        setAttachError(interpolate(copy.attachTooMany, { max: MAX_ATTACHMENTS }));
        break;
      }
      if (!isAllowedAttachmentType(file.type)) {
        setAttachError(interpolate(copy.attachUnsupported, { name: file.name }));
        continue;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setAttachError(interpolate(copy.attachTooLarge, { name: file.name, size: MAX_MB }));
        continue;
      }
      try {
        // Local preview first, then the upload, so the chip appears immediately.
        const preview = await readAsDataUrl(file);
        const id = `${Date.now()}-${accepted.length}`;
        const placeholder: PendingAttachment = {
          id,
          name: file.name,
          type: file.type,
          size: file.size,
          preview,
          uploading: true
        };
        accepted.push(placeholder);
        setAttachments((current) => [...current, placeholder].slice(0, MAX_ATTACHMENTS));

        const uploaded = await uploadFile(file);
        setAttachments((current) =>
          current.map((item) =>
            item.id === id
              ? { ...item, path: uploaded.path, data: uploaded.data, uploading: false }
              : item
          )
        );
      } catch {
        setAttachError(copy.error);
        setAttachments((current) => current.filter((item) => item.uploading !== true));
      }
    }

  };

  const uploadFile = async (file: File): Promise<{ path?: string; data?: string }> => {
    const body = new FormData();
    body.append("file", file);
    const response = await fetch("/api/support/attachments", { method: "POST", body });
    if (response.ok) {
      const payload = (await response.json()) as { attachment: { path: string } };
      return { path: payload.attachment.path };
    }
    // 503 means this deployment has no object storage, not that the file is bad.
    // The thread can still carry the file inline, which is how attachments
    // worked before the bucket existed, so the feature stays available.
    if (response.status !== 503) throw new Error("UPLOAD_FAILED");
    return { data: await readAsDataUrl(file) };
  };

  const removeFile = (id: string) => {
    setAttachments((current) => current.filter((file) => file.id !== id));
    setAttachError(null);
  };

  const uploading = attachments.some((file) => file.uploading);
  const readyAttachments = attachments.filter((file) => Boolean(file.path || file.data));
  const canSend =
    !uploading && (draft.trim().length > 0 || readyAttachments.length > 0);

  return (
    <section className="panel support-panel">
      <div className="panel-head support-head">
        <div className="support-identity">
          <span className="avatar support-avatar" aria-hidden="true">{supportAgent ? supportAgentInitials : "CS"}</span>
          <div>
            <h2 className="display-h3">{supportAgent ?? copy.title}</h2>
            <p className="caption">
              {supportAgent ? copy.agentRole : copy.dedicatedPending}
            </p>
          </div>
        </div>
        <div className="support-head-meta">
          <span className="support-reply-note">{copy.online}</span>
          {unread > 0 && <span className="thread-badge">{interpolate(copy.unread, { count: unread })}</span>}
        </div>
      </div>

      <div className="support-thread" role="log" aria-live="polite" aria-label={copy.title}>
        {messages.length === 0 ? (
          <div className="module-empty support-empty">
            <span className="empty-icon"><MessageSquare size={18} aria-hidden="true" /></span>
            <p className="empty-title">{copy.emptyTitle}</p>
            <p className="empty-copy">{copy.emptyBody}</p>
          </div>
        ) : (
          messages.map((message) => {
            const state = delivery[message.id];
            return (
              <article
                key={message.id}
                className={`support-bubble ${message.role === "client" ? "from-client" : "from-operator"}`}
              >
                <header>
                  <strong>{message.role === "client" ? copy.you : message.authorName || copy.team}</strong>
                  <time dateTime={message.createdAt}>{formatTime(message.createdAt, locale)}</time>
                </header>
                {message.body ? <p>{message.body}</p> : null}
                {message.attachments.length > 0 && <AttachmentList files={message.attachments} />}
                {message.role === "client" && state && (
                  <span className={`support-delivery ${state}`}>
                    {state === "sending" ? <Loader2 size={11} className="spin" /> : <AlertCircle size={11} />}
                    {state === "sending" ? copy.sending : copy.failed}
                    {state === "failed" && (
                      <button
                        type="button"
                        onClick={() => void deliver(message.body, message.id, message.attachments)}
                      >
                        {copy.retry}
                      </button>
                    )}
                  </span>
                )}
                {message.role === "client" && !state && (
                  <span className="support-delivery sent"><Check size={11} />{copy.sent}</span>
                )}
              </article>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="form-error support-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="row-action"
            onClick={() => {
              setError(null);
              setRetryKey((key) => key + 1);
            }}
          >
            {copy.retry}
          </button>
        </div>
      )}

      {attachmentsEnabled && attachments.length > 0 && (
        <div className="composer-attachments">
          {attachments.map((file) => (
            <span key={file.id} className="composer-file">
              {file.type.startsWith("image/") && file.preview ? (
                <img src={file.preview} alt="" />
              ) : (
                <FileText size={18} aria-hidden="true" />
              )}
              <span>
                {file.name}
                <small>{file.uploading ? copy.attachUploading : formatFileSize(file.size)}</small>
              </span>
              <button type="button" onClick={() => removeFile(file.id)} aria-label={copy.attachRemove}>
                <X size={11} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
      {attachmentsEnabled && attachError && (
        <p className="form-error support-attach-error" role="alert">{attachError}</p>
      )}

      {copy.topics.length > 0 && (
        <div className="support-topics">
          <span className="support-topics-label">{copy.topicsTitle}</span>
          <div className="support-topic-chips">
            {copy.topics.map((topic) => (
              <button
                key={topic.label}
                type="button"
                className="support-topic"
                title={copy.topicsCaption}
                onClick={() => {
                  // Only fills an empty composer: never overwrite a draft the
                  // client has already started typing.
                  setDraft((current) => (current.trim() ? current : topic.text));
                  draftRef.current?.focus();
                }}
              >
                <Sparkles size={11} aria-hidden="true" />{topic.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <form className="support-composer" onSubmit={submit}>
        {attachmentsEnabled && (
          <>
            <input
              ref={fileRef}
              className="attach-input"
              type="file"
              accept={ACCEPT}
              multiple
              onChange={addFiles}
              tabIndex={-1}
            />
            <button
              className="attach-button"
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label={copy.attach}
              title={copy.attach}
              disabled={attachments.length >= MAX_ATTACHMENTS}
            >
              <Paperclip size={14} aria-hidden="true" />
            </button>
          </>
        )}
        <textarea
          id="support-draft"
          ref={draftRef}
          rows={2}
          maxLength={4000}
          aria-label={copy.placeholder}
          placeholder={copy.placeholder}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (canSend) void deliver(draft, undefined, attachments);
            }
          }}
        />
        <button className="primary-action" type="submit" disabled={!canSend}>
          <Send size={14} aria-hidden="true" /> {copy.send}
        </button>
      </form>
      <p className="support-footnote">
        {attachmentsEnabled
          ? interpolate(copy.attachHint, { size: MAX_MB, max: MAX_ATTACHMENTS })
          : copy.online}
      </p>
    </section>
  );
}
