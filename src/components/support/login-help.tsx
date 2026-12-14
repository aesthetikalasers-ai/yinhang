"use client";

import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

const copy: Record<string, string[]> = {
  zh: ["登录遇到问题？联系客服", "忘记密码", "收不到验证码", "无法登录", "请使用登录页的忘记密码功能。", "请检查设备时间和网络后重试。", "请通过银行官方公布的电话联系人工服务。", "已提交，请在此查看回复。", "暂时无法处理，请稍后再试。", "仅选择问题，无需提供密码或验证码。新请求会替换上一条。"],
  en: ["Sign-in help · Contact support", "Forgot password", "Missing code", "Cannot sign in", "Use the forgot password link on the sign-in page.", "Check your device clock and connection, then retry.", "Call the number published by your bank for further help.", "Sent. Check here for a reply.", "Please try again later.", "Never share passwords or codes. A new request replaces the previous one."],
  ja: ["ログインのお問い合わせ", "パスワードを忘れた", "コードが届かない", "ログインできない", "ログイン画面でパスワードを再設定してください。", "端末の時刻と通信環境を確認して再試行してください。", "銀行公式の電話窓口にご相談ください。", "送信済みです。こちらで返信をご確認ください。", "後でもう一度お試しください。", "パスワードやコードは不要です。新しい依頼で前の依頼を置き換えます。"],
  es: ["Ayuda para iniciar sesión", "Olvidé mi contraseña", "No recibo el código", "No puedo entrar", "Use el enlace para restablecer la contraseña.", "Verifique la hora del dispositivo y la conexión e inténtelo de nuevo.", "Llame al número oficial de su banco.", "Enviado. Consulte aquí la respuesta.", "Inténtelo más tarde.", "No comparta contraseñas ni códigos. Una solicitud nueva sustituye a la anterior."]
};

import { ALLOWED_ATTACHMENT_TYPES } from "@/lib/support/limits";
import { GUEST_FILE_LIMIT, type GuestThread } from "@/lib/support/guest-types";

const endpoint = "/api/support/login";

export function LoginHelpLink({ locale, fromRegistration = false }: {
  locale: string;
  fromRegistration?: boolean;
}) {
  return (
    <Link className="secondary-action large" style={{ marginTop: 16 }}
      href={fromRegistration ? "/support?from=register" : "/support"}>
      <MessageSquare size={16} aria-hidden="true" />
      {({ zh: "联系客服", ja: "サポートに連絡", es: "Contactar con soporte" } as Record<string, string>)[locale] ?? "Contact support"}
    </Link>
  );
}

function awaitingReply(thread: GuestThread) {
  const last = thread.messages?.at(-1);
  return last ? last.role === "guest" : thread.issue !== undefined && thread.reply === null;
}

export function LoginHelp({ locale = "en", desk = false }: { locale?: string; desk?: boolean }) {
  const labels = copy[locale] ?? copy.en;
  const [threads, setThreads] = useState<GuestThread[]>([]);
  const [selected, setSelected] = useState<string>();
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refreshFailed, setRefreshFailed] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const active = desk ? threads.find(thread => thread.id === selected) : threads[0];
  const pending = threads.filter(awaitingReply).length;

  useEffect(() => {
    if (busy) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch(endpoint + (desk ? "?desk" : ""), {
          cache: "no-store",
          signal: controller.signal
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!stopped) {
          setThreads(data);
          setRefreshFailed(false);
        }
      } catch {
        if (!stopped) setRefreshFailed(true);
      }
      if (!stopped) timer = setTimeout(refresh, 4000);
    }
    void refresh();
    return () => {
      stopped = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [busy, desk]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (desk && !active) || (!draft.trim() && !file)) return;
    setError("");
    if (file && file.size > GUEST_FILE_LIMIT) {
      setError("Choose a file no larger than 3 MB.");
      return;
    }
    const body = new FormData();
    body.set("body", draft.trim());
    if (file) body.set("file", file);
    setBusy(true);
    try {
      const response = await fetch(endpoint + (desk ? "?desk=" + encodeURIComponent(active!.id) : ""), {
        method: "POST",
        headers: { "x-login-help": "1" },
        body
      });
      if (!response.ok) {
        setError(response.status === 415 ? "Choose a PNG, JPG, WebP, GIF or PDF file." :
          response.status === 429 ? "Please wait before sending another message." :
          file && response.status === 503 ? "File upload is unavailable. You can still send a text message." :
          "Message could not be sent. Please try again.");
        return;
      }
      setThreads(await response.json());
      setDraft("");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
    } catch {
      setError("Message could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="signin-card" style={{ maxWidth: desk ? undefined : 720, margin: "24px auto" }}>
      <h2>{desk ? "Unassigned guest conversations" : "Contact support"}</h2>
      {desk ? (
        <>
          <p>{pending} awaiting reply</p>
          {threads.length > 0 && (
            <label>Guest conversation{" "}
              <select disabled={busy} value={active?.id ?? ""} onChange={event => {
                setSelected(event.target.value);
                setDraft("");
                setFile(null);
                setError("");
                if (fileInput.current) fileInput.current.value = "";
              }}>
                <option value="">Select a guest</option>
                {threads.map(thread => (
                  <option key={thread.id} value={thread.id}>
                    Guest {thread.id.slice(0, 8)} · {awaitingReply(thread) ? "Awaiting reply" : "Replied"}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      ) : <p className="signin-sub">Send us a message or attach a screenshot. Never share passwords or verification codes.</p>}
      <div role="log" aria-label="Conversation" style={{ maxHeight: 360, overflowY: "auto", overflowWrap: "anywhere" }}>
        {!active && desk && <p>No guest conversations yet.</p>}
        {active?.issue !== undefined && (
          <p><strong>Guest</strong> · {labels[1 + active.issue]}</p>
        )}
        {active?.reply != null && (
          <p><strong>Support</strong> · {labels[4 + active.reply]}</p>
        )}
        {active?.messages?.map(message => (
          <article key={message.id} style={{ marginBlock: 12 }}>
            <strong>{message.role === "operator" ? "Support" : desk ? "Guest" : "You"}</strong>
            {message.body && <p style={{ whiteSpace: "pre-wrap" }}>{message.body}</p>}
            {message.attachment && (
              <a className="row-action" target="_blank" rel="noreferrer"
                href={endpoint + "?file=" + encodeURIComponent(message.attachment.id) + (desk ? "&desk" : "")}>
                {message.attachment.name}
              </a>
            )}
          </article>
        ))}
      </div>
      {(!desk || active) && (
        <form className="signin-form" onSubmit={send}>
          <label>Message
            <textarea rows={3} maxLength={4000} value={draft} disabled={busy}
              onChange={event => setDraft(event.target.value)}
              style={{ display: "block", width: "100%" }} />
          </label>
          <label>Attach a file (PNG, JPG, WebP, GIF or PDF, up to 3 MB)
            <input ref={fileInput} type="file" accept={ALLOWED_ATTACHMENT_TYPES.join(",")}
              disabled={busy} onChange={event => setFile(event.currentTarget.files?.[0] ?? null)}
              style={{ display: "block", maxWidth: "100%" }} />
          </label>
          <button className="primary-action large" type="submit" disabled={busy || (!draft.trim() && !file)}>
            {busy ? "Sending…" : "Send message"}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {refreshFailed && <p role="status">Connection interrupted. Retrying…</p>}
    </section>
  );
}
