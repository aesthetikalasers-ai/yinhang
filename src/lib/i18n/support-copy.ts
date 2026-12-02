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
  title: "Relationship support",
  subtitle: "A secure conversation with your private banking team.",
  online: "Your relationship team replies here, usually within one business day.",
  placeholder: "Write a message…",
  send: "Send",
  sending: "Sending…",
  sent: "Sent",
  failed: "Not delivered",
  retry: "Retry",
  emptyTitle: "No messages yet",
  emptyBody: "Send the first message. Your relationship team will reply here.",
  you: "You",
  team: "Relationship team",
  unread: "{count} unread",
  loading: "Loading conversation…",
  error: "The conversation could not be loaded. Please try again.",
  offline: "Not connected",
  entry: "Contact your support team",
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
  subtitle: "与您的私人银行客户顾问团队安全沟通。",
  online: "客户顾问团队会在此回复，通常在一个工作日内。",
  placeholder: "输入消息…",
  send: "发送",
  sending: "发送中…",
  sent: "已发送",
  failed: "发送失败",
  retry: "重试",
  emptyTitle: "尚无消息",
  emptyBody: "发送第一条消息，您的客户顾问团队会在此回复。",
  you: "您",
  team: "客户顾问团队",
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
  subtitle: "プライベートバンキング担当チームとの安全なやり取り。",
  online: "担当チームがここで返信します。通常 1 営業日以内です。",
  placeholder: "メッセージを入力…",
  send: "送信",
  sending: "送信中…",
  sent: "送信済み",
  failed: "未送信",
  retry: "再試行",
  emptyTitle: "メッセージはありません",
  emptyBody: "最初のメッセージを送信してください。担当チームがここで返信します。",
  you: "お客さま",
  team: "担当チーム",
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
  title: "Soporte de relación",
  subtitle: "Conversación segura con su equipo de banca privada.",
  online: "Su equipo responde aquí, normalmente en un día laborable.",
  placeholder: "Escriba un mensaje…",
  send: "Enviar",
  sending: "Enviando…",
  sent: "Enviado",
  failed: "No entregado",
  retry: "Reintentar",
  emptyTitle: "Aún no hay mensajes",
  emptyBody: "Envíe el primer mensaje. Su equipo de relación responderá aquí.",
  you: "Usted",
  team: "Equipo de relación",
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
