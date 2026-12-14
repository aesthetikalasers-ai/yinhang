"use client";

import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const copy: Record<string, string[]> = {
  zh: ["登录遇到问题？联系客服", "忘记密码", "收不到验证码", "无法登录", "请使用登录页的忘记密码功能。", "请检查设备时间和网络后重试。", "请通过银行官方公布的电话联系人工服务。", "已提交，请在此查看回复。", "暂时无法处理，请稍后再试。", "仅选择问题，无需提供密码或验证码。新请求会替换上一条。"],
  en: ["Sign-in help · Contact support", "Forgot password", "Missing code", "Cannot sign in", "Use the forgot password link on the sign-in page.", "Check your device clock and connection, then retry.", "Call the number published by your bank for further help.", "Sent. Check here for a reply.", "Please try again later.", "Never share passwords or codes. A new request replaces the previous one."],
  ja: ["ログインのお問い合わせ", "パスワードを忘れた", "コードが届かない", "ログインできない", "ログイン画面でパスワードを再設定してください。", "端末の時刻と通信環境を確認して再試行してください。", "銀行公式の電話窓口にご相談ください。", "送信済みです。こちらで返信をご確認ください。", "後でもう一度お試しください。", "パスワードやコードは不要です。新しい依頼で前の依頼を置き換えます。"],
  es: ["Ayuda para iniciar sesión", "Olvidé mi contraseña", "No recibo el código", "No puedo entrar", "Use el enlace para restablecer la contraseña.", "Verifique la hora del dispositivo y la conexión e inténtelo de nuevo.", "Llame al número oficial de su banco.", "Enviado. Consulte aquí la respuesta.", "Inténtelo más tarde.", "No comparta contraseñas ni códigos. Una solicitud nueva sustituye a la anterior."]
};

type Ticket = { id: string; issue: number; reply: number | null; time: number };

export function LoginHelpLink({ locale, fromRegistration = false }: {
  locale: string;
  fromRegistration?: boolean;
}) {
  return (
    <Link className="secondary-action large" style={{ marginTop: 16 }}
      href={fromRegistration ? "/support?from=register" : "/support"}>
      <MessageSquare size={16} aria-hidden="true" />
      {(copy[locale] ?? copy.en)[0]}
    </Link>
  );
}

export function LoginHelp({ locale = "zh", desk = false }: { locale?: string; desk?: boolean }) {
  const labels = copy[locale] ?? copy.en;
  const [open, setOpen] = useState(true);
  const [rows, setRows] = useState<Ticket[]>([]);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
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

  async function send(choice: number, id?: string) {
    version.current++;
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(endpoint + "?choice=" + choice + (id ? "&desk=" + id : ""), {
        method: "POST", headers: { "x-login-help": "1" }
      });
      if (!res.ok) throw new Error();
      setRows(await res.json());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const conversation = (
    <div className="panel" style={{ padding: 12, marginTop: 8 }}>
      {!desk && <p>{labels[9]}</p>}
      {desk && !rows.length && <p>暂无登录求助</p>}
      {rows.map(t => (
        <article key={t.id} style={{ marginBlock: 12 }}>
          <strong>{labels[1 + t.issue]}</strong>{" "}
          {desk && <time>{new Date(t.time).toLocaleString("zh-CN")}</time>}
          <p aria-live="polite">{t.reply === null ? (desk ? "待回复" : labels[7]) : labels[4 + t.reply]}</p>
          {desk && t.reply === null && labels.slice(4, 7).map((label, index) => (
            <button key={label} type="button" className="row-action" disabled={busy}
              onClick={() => void send(index, t.id)}>{label}</button>
          ))}
        </article>
      ))}
      {!desk && labels.slice(1, 4).map((label, index) => (
        <button key={label} type="button" className="row-action" disabled={busy}
          onClick={() => void send(index)}>{label}</button>
      ))}
      {(failed || refreshFailed) && <p role="alert">{labels[8]}</p>}
    </div>
  );

  if (!desk) {
    return (
      <section className="signin-card" style={{ maxWidth: 640, margin: "36px auto" }}>
        <h1 className="display-h3">{labels[0]}</h1>
        {conversation}
      </section>
    );
  }

  return (
    <details open onToggle={(event) => setOpen(event.currentTarget.open)} style={{ marginBlock: 16 }}>
      <summary className="secondary-action large">
        <MessageSquare size={16} aria-hidden="true" />
        {"登录求助 · 待回复 " + rows.filter(t => t.reply === null).length}
      </summary>
      {conversation}
    </details>
  );
}
