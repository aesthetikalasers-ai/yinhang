"use client";

import type { GuestThread } from "@/lib/support/guest";
import { MessageSquare } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const copy: Record<string, string[]> = {
  zh: ["访客联系客服", "忘记密码", "收不到验证码", "无法登录", "请使用登录页的忘记密码功能。", "请检查设备时间和网络后重试。", "请通过银行官方公布的电话联系人工服务。", "已提交，请在此查看回复。", "暂时无法处理，请稍后再试。", "请勿发送密码、验证码、卡号或证件信息。仅在本浏览器显示最近 24 小时的消息。", "访客", "客服", "输入消息", "发送"],
  en: ["Chat as a guest", "Forgot password", "Missing code", "Cannot sign in", "Use the forgot password link on the sign-in page.", "Check your device clock and connection, then retry.", "Call the number published by your bank for further help.", "Sent. Check here for a reply.", "Please try again later.", "Never send passwords, codes, card or ID details. Messages appear in this browser for 24 hours.", "Guest", "Support", "Message", "Send"],
  ja: ["ゲストで問い合わせ", "パスワードを忘れた", "コードが届かない", "ログインできない", "ログイン画面でパスワードを再設定してください。", "端末の時刻と通信環境を確認して再試行してください。", "銀行公式の電話窓口にご相談ください。", "送信済みです。こちらで返信をご確認ください。", "後でもう一度お試しください。", "パスワード、認証コード、カード番号、本人確認情報は送らないでください。このブラウザで24時間表示されます。", "ゲスト", "サポート", "メッセージ", "送信"],
  es: ["Contactar como visitante", "Olvidé mi contraseña", "No recibo el código", "No puedo entrar", "Use el enlace para restablecer la contraseña.", "Verifique la hora del dispositivo y la conexión e inténtelo de nuevo.", "Llame al número oficial de su banco.", "Enviado. Consulte aquí la respuesta.", "Inténtelo más tarde.", "No envíe contraseñas, códigos, tarjetas ni documentos. Historial de 24 h en este navegador.", "Visitante", "Soporte", "Mensaje", "Enviar"],
};



function showNewest(node: HTMLParagraphElement | null) {
  const log = node?.parentElement;
  if (log) log.scrollTop = log.scrollHeight;
}

export function LoginHelp({ locale = "zh", desk = false }: { locale?: string; desk?: boolean }) {
  const labels = copy[locale] ?? copy.en;
  const [open, setOpen] = useState(desk);
  const [rows, setRows] = useState<GuestThread[]>([]);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const version = useRef(0);
  const endpoint = "/api/support/login";

  useEffect(() => {
    if (!open || busy) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      const current = version.current;
      try {
        const res = await fetch(endpoint + (desk ? "?desk" : ""), { cache: "no-store" });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!stopped && current === version.current) {
          setRows(data);
          setRefreshFailed(false);
        }
      } catch {
        if (!stopped && current === version.current) setRefreshFailed(true);
      }
      if (!stopped) timer = setTimeout(refresh, 5000);
    }
    void refresh();
    return () => { stopped = true; clearTimeout(timer); };
  }, [open, busy, desk]);

  async function send(id: string) {
    const body = drafts[id]?.trim();
    if (!body || busy) return;
    version.current++;
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(endpoint + (desk ? "?desk=" + id : ""), {
        method: "POST", body, headers: { "x-login-help": "1" }
      });
      if (!res.ok) throw new Error();
      setRows(await res.json());
      setDrafts(prev => ({ ...prev, [id]: "" }));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <details open={desk || undefined} onToggle={(event) => setOpen(event.currentTarget.open)}
      style={{ marginBlock: 16 }}>
      <summary className="secondary-action large">
        <MessageSquare size={16} aria-hidden="true" />
        {desk ? "访客咨询 · 待回复 " + rows.filter(t => !t.messages.at(-1)?.staff).length : labels[0]}
      </summary>
      <div className="panel" style={{ padding: 12, marginTop: 8 }}>
        {!desk && <p>{labels[9]}</p>}
        {desk && !rows.length && <p>暂无访客咨询</p>}
        {(desk ? rows : [{ id: "guest", messages: rows[0]?.messages ?? [] }]).map(t => (
          <article key={t.id} style={{ marginBlock: 12 }}>
            {desk && <strong>访客 {t.id.slice(0, 8)} · {t.messages.at(-1)?.staff ? "已回复" : "待回复"}</strong>}
            <div role="log" style={{ maxHeight: 260, overflowY: "auto", overflowWrap: "anywhere" }}>
              {t.messages.map((m, i) => (
                <p ref={i === t.messages.length - 1 ? showNewest : undefined} key={m.time + "-" + i} style={{ whiteSpace: "pre-wrap" }}>
                  <strong>{labels[m.staff ? 11 : 10]}</strong>{" "}
                  <small>{new Date(m.time).toLocaleTimeString(locale)}</small><br />
                  {typeof m.body === "number" ? labels[(m.staff ? 4 : 1) + m.body] : m.body}
                </p>
              ))}
            </div>
            <form onSubmit={e => { e.preventDefault(); void send(t.id); }}>
              <textarea style={{ width: "100%", padding: 8 }} rows={2} maxLength={500}
                aria-label={labels[12]} placeholder={labels[12]} disabled={busy}
                value={drafts[t.id] ?? ""} onChange={e => setDrafts({ ...drafts, [t.id]: e.target.value })} />
              <button type="submit" className="row-action" disabled={busy || !drafts[t.id]?.trim()}>
                {labels[13]}
              </button>
            </form>
          </article>
        ))}
        {(failed || refreshFailed) && <p role="alert">{labels[8]}</p>}
      </div>
    </details>
  );
}
