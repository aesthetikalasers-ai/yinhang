import type { Locale } from "@/lib/i18n/messages/en";

/**
 * Copy for the secure message thread shared by the client portal and the
 * operator console.
 *
 * The thread is a human, queued conversation rather than a live chat, so the UI
 * states the expected reply time instead of a presence indicator.
 */
export type SupportCopy = {
  title: string;
  subtitle: string;
  /** Short role line shown under the agent's name. */
  agentRole: string;
  /** Names the client's dedicated support agent when one is assigned. */
  dedicated: string;
  dedicatedPending: string;
  online: string;
  placeholder: string;
  send: string;
  sending: string;
  sent: string;
  failed: string;
  retry: string;
  emptyTitle: string;
  emptyBody: string;
  you: string;
  team: string;
  unread: string;
  loading: string;
  error: string;
  offline: string;
  entry: string;
  attach: string;
  attachHint: string;
  attachRemove: string;
  attachUploading: string;
  attachTooLarge: string;
  attachTooMany: string;
  attachUnsupported: string;
  attachments: string;
};

const en: SupportCopy = {
  title: "Dedicated support",
  subtitle: "A secure conversation with your dedicated support agent.",
  agentRole: "Your dedicated support agent",
  dedicated: "Your dedicated support agent: {name}",
  dedicatedPending: "A dedicated support agent will be assigned during onboarding.",
  online: "Usually replies within one business day.",
  placeholder: "Write a message…",
  send: "Send",
  sending: "Sending…",
  sent: "Sent",
  failed: "Not delivered",
  retry: "Retry",
  emptyTitle: "No messages yet",
  emptyBody: "Send the first message. Your dedicated support agent will reply here.",
  you: "You",
  team: "Dedicated support",
  unread: "{count} unread",
  loading: "Loading conversation…",
  error: "The conversation could not be loaded. Please try again.",
  offline: "Not connected",
  entry: "Contact your support agent",
  attach: "Attach a file",
  attachHint: "Images or PDF, up to {size} MB each ({max} files maximum).",
  attachRemove: "Remove attachment",
  attachUploading: "Preparing…",
  attachTooLarge: "{name} is larger than {size} MB. Please compress it or send a smaller file.",
  attachTooMany: "You can attach up to {max} files to one message.",
  attachUnsupported: "{name} is not a supported format. Send an image (PNG, JPG, WebP) or a PDF.",
  attachments: "Attachments"
};

const zh: SupportCopy = {
  title: "专属客服",
  subtitle: "与您的专属客服安全沟通。",
  agentRole: "您的专属客服",
  dedicated: "您的专属客服：{name}",
  dedicatedPending: "专属客服将在开户后指派，在此之前由客服团队受理您的消息。",
  online: "通常在一个工作日内回复。",
  placeholder: "输入消息…",
  send: "发送",
  sending: "发送中…",
  sent: "已发送",
  failed: "发送失败",
  retry: "重试",
  emptyTitle: "尚无消息",
  emptyBody: "发送第一条消息，您的专属客服会在此回复。",
  you: "您",
  team: "专属客服",
  unread: "{count} 条未读",
  loading: "正在加载会话…",
  error: "会话暂时无法加载，请稍后重试。",
  offline: "连接已断开",
  entry: "联系专属客服",
  attach: "添加图片或文件",
  attachHint: "支持图片或 PDF，单个不超过 {size} MB，最多 {max} 个。",
  attachRemove: "移除附件",
  attachUploading: "处理中…",
  attachTooLarge: "{name} 超过 {size} MB，请压缩后重新上传。",
  attachTooMany: "单条消息最多添加 {max} 个附件。",
  attachUnsupported: "{name} 格式不受支持，请上传图片（PNG、JPG、WebP）或 PDF。",
  attachments: "附件"
};

const ja: SupportCopy = {
  title: "専任サポート",
  subtitle: "専任サポートとの安全なやり取り。",
  agentRole: "専任サポート",
  dedicated: "専任サポート：{name}",
  dedicatedPending: "専任サポートは口座開設後に割り当てられます。",
  online: "通常 1 営業日以内に返信します。",
  placeholder: "メッセージを入力…",
  send: "送信",
  sending: "送信中…",
  sent: "送信済み",
  failed: "未送信",
  retry: "再試行",
  emptyTitle: "メッセージはありません",
  emptyBody: "最初のメッセージを送信してください。専任サポートがここで返信します。",
  you: "お客さま",
  team: "専任サポート",
  unread: "{count} 件未読",
  loading: "会話を読み込み中…",
  error: "会話を読み込めませんでした。後ほど再度お試しください。",
  offline: "未接続",
  entry: "担当サポートへ連絡",
  attach: "ファイルを添付",
  attachHint: "画像または PDF、1 件あたり {size} MB まで（最大 {max} 件）。",
  attachRemove: "添付を削除",
  attachUploading: "準備中…",
  attachTooLarge: "{name} は {size} MB を超えています。圧縮して再度アップロードしてください。",
  attachTooMany: "1 通に添付できるファイルは最大 {max} 件です。",
  attachUnsupported: "{name} は未対応の形式です。画像（PNG、JPG、WebP）または PDF をご利用ください。",
  attachments: "添付ファイル"
};

const es: SupportCopy = {
  title: "Soporte dedicado",
  subtitle: "Conversación segura con su agente de soporte dedicado.",
  agentRole: "Su agente de soporte dedicado",
  dedicated: "Su agente de soporte dedicado: {name}",
  dedicatedPending: "Se asignará un agente de soporte dedicado durante la apertura.",
  online: "Normalmente responde en un día laborable.",
  placeholder: "Escriba un mensaje…",
  send: "Enviar",
  sending: "Enviando…",
  sent: "Enviado",
  failed: "No entregado",
  retry: "Reintentar",
  emptyTitle: "Aún no hay mensajes",
  emptyBody: "Envíe el primer mensaje. Su agente de soporte dedicado responderá aquí.",
  you: "Usted",
  team: "Soporte dedicado",
  unread: "{count} sin leer",
  loading: "Cargando conversación…",
  error: "No se pudo cargar la conversación. Inténtelo de nuevo.",
  offline: "Sin conexión",
  entry: "Contactar con soporte",
  attach: "Adjuntar archivo",
  attachHint: "Imágenes o PDF, hasta {size} MB cada uno (máximo {max} archivos).",
  attachRemove: "Quitar archivo",
  attachUploading: "Preparando…",
  attachTooLarge: "{name} supera los {size} MB. Compŕimalo e inténtelo de nuevo.",
  attachTooMany: "Puede adjuntar hasta {max} archivos por mensaje.",
  attachUnsupported: "{name} no es un formato admitido. Envíe una imagen (PNG, JPG, WebP) o un PDF.",
  attachments: "Archivos adjuntos"
};

const supportCopy: Record<Locale, SupportCopy> = { en, zh, ja, es };

export function supportFor(locale: Locale): SupportCopy {
  return supportCopy[locale] ?? en;
}
