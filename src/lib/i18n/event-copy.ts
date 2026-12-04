/** Copy for client event emails, in the client's preferred language. */

import type { Locale } from "./index";

export type ClientEventKind =
  | "account.frozen"
  | "account.unfrozen"
  | "beneficiary.added"
  | "beneficiary.removed"
  | "transfer.settled"
  | "transfer.rejected"
  | "statement.ready";

export type ClientEventTemplate = { subject: string; body: string };

type Copy = Record<ClientEventKind, ClientEventTemplate>;

const en: Copy = {
  "account.frozen": {
    subject: "Your account services are on hold",
    body:
      "Hello {name},\n\nAccount services have been temporarily restricted.\nReason: {reason}\n\nPlease contact your dedicated support agent.\n\n{link}"
  },
  "account.unfrozen": {
    subject: "Your account services are restored",
    body: "Hello {name},\n\nAccount services are available again.\n\n{link}"
  },
  "beneficiary.added": {
    subject: "New payee added",
    body:
      "Hello {name},\n\n{beneficiary} was added to your transfer address book.\nFor your protection, transfers to a new payee are blocked until {date}.\n\n{link}"
  },
  "beneficiary.removed": {
    subject: "Payee removed",
    body: "Hello {name},\n\n{beneficiary} was removed from your transfer address book.\n\n{link}"
  },
  "transfer.settled": {
    subject: "Transfer completed · {amount}",
    body:
      "Hello {name},\n\nYour transfer of {amount} has been approved and settled.\nReference: {reference}\n\n{link}"
  },
  "transfer.rejected": {
    subject: "Transfer not completed · {amount}",
    body:
      "Hello {name},\n\nYour transfer of {amount} was not approved. The hold has been released.\nReason: {reason}\n\n{link}"
  },
  "statement.ready": {
    subject: "Your statement for {period} is ready",
    body:
      "Hello {name},\n\nYour account statement for {period} has been generated and is available in the portal.\n\n{link}"
  }
};

const zh: Copy = {
  "account.frozen": {
    subject: "账户服务已暂停",
    body:
      "您好 {name}：\n\n您的账户服务已被临时限制。\n原因：{reason}\n\n请联系您的客户经理。\n\n{link}"
  },
  "account.unfrozen": {
    subject: "账户服务已恢复",
    body: "您好 {name}：\n\n您的账户服务已恢复正常。\n\n{link}"
  },
  "beneficiary.added": {
    subject: "已添加新的收款人",
    body:
      "您好 {name}：\n\n{beneficiary} 已添加到您的转账地址簿。\n为保障资金安全，在 {date} 之前无法向该收款地址转账。\n\n{link}"
  },
  "beneficiary.removed": {
    subject: "已移除收款人",
    body: "您好 {name}：\n\n{beneficiary} 已从您的转账地址簿中移除。\n\n{link}"
  },
  "transfer.settled": {
    subject: "转账已完成 · {amount}",
    body: "您好 {name}：\n\n您 {amount} 的转账已通过审批并完成结算。\n附言：{reference}\n\n{link}"
  },
  "transfer.rejected": {
    subject: "转账未完成 · {amount}",
    body: "您好 {name}：\n\n您 {amount} 的转账未获批准，冻结金额已释放。\n原因：{reason}\n\n{link}"
  },
  "statement.ready": {
    subject: "您的 {period} 对账单已生成",
    body: "您好 {name}：\n\n您 {period} 的账户对账单已生成，可登录门户下载。\n\n{link}"
  }
};

const ja: Copy = {
  "account.frozen": {
    subject: "口座サービスの一時停止",
    body:
      "{name} 様\n\n口座サービスを一時的に制限しました。\n理由：{reason}\n\n担当者までご連絡ください。\n\n{link}"
  },
  "account.unfrozen": {
    subject: "口座サービスを再開しました",
    body: "{name} 様\n\n口座サービスがご利用いただける状態に戻りました。\n\n{link}"
  },
  "beneficiary.added": {
    subject: "振込先アドレス帳に追加しました",
    body:
      "{name} 様\n\n{beneficiary} を振込先アドレス帳に追加しました。\n安全のため、{date} までこの振込先への送金はできません。\n\n{link}"
  },
  "beneficiary.removed": {
    subject: "振込先アドレス帳から削除しました",
    body: "{name} 様\n\n{beneficiary} を振込先アドレス帳から削除しました。\n\n{link}"
  },
  "transfer.settled": {
    subject: "送金完了 · {amount}",
    body: "{name} 様\n\n{amount} の送金が承認され、決済されました。\n参照：{reference}\n\n{link}"
  },
  "transfer.rejected": {
    subject: "送金未完了 · {amount}",
    body: "{name} 様\n\n{amount} の送金は承認されませんでした。保留額は解除されています。\n理由：{reason}\n\n{link}"
  },
  "statement.ready": {
    subject: "{period} の明細書ができました",
    body: "{name} 様\n\n{period} の口座明細書を生成しました。ポータルからダウンロードできます。\n\n{link}"
  }
};

const es: Copy = {
  "account.frozen": {
    subject: "Servicios de cuenta suspendidos",
    body:
      "Hola {name}:\n\nLos servicios de su cuenta están temporalmente restringidos.\nMotivo: {reason}\n\nContacte con su gestor.\n\n{link}"
  },
  "account.unfrozen": {
    subject: "Servicios de cuenta restablecidos",
    body: "Hola {name}:\n\nLos servicios de su cuenta vuelven a estar disponibles.\n\n{link}"
  },
  "beneficiary.added": {
    subject: "Destinatario añadido a la agenda",
    body:
      "Hola {name}:\n\n{beneficiary} se añadió a su agenda de transferencias.\nPor seguridad, las transferencias a este destinatario están bloqueadas hasta el {date}.\n\n{link}"
  },
  "beneficiary.removed": {
    subject: "Destinatario eliminado de la agenda",
    body: "Hola {name}:\n\n{beneficiary} se eliminó de su agenda de transferencias.\n\n{link}"
  },
  "transfer.settled": {
    subject: "Transferencia completada · {amount}",
    body:
      "Hola {name}:\n\nSu transferencia de {amount} ha sido aprobada y liquidada.\nReferencia: {reference}\n\n{link}"
  },
  "transfer.rejected": {
    subject: "Transferencia no completada · {amount}",
    body:
      "Hola {name}:\n\nSu transferencia de {amount} no fue aprobada. La retención ha sido liberada.\nMotivo: {reason}\n\n{link}"
  },
  "statement.ready": {
    subject: "Su extracto de {period} está listo",
    body:
      "Hola {name}:\n\nSu extracto de cuenta de {period} se ha generado y está disponible en el portal.\n\n{link}"
  }
};

const COPIES: Record<Locale, Copy> = { en, zh, ja, es };

export function eventCopyFor(locale: string, kind: ClientEventKind): ClientEventTemplate {
  const table = COPIES[(locale as Locale) in COPIES ? (locale as Locale) : "en"];
  return table[kind];
}
