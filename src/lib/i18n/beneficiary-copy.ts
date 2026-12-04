/** Copy for the beneficiary register and the transfer picker. */
export type BeneficiaryCopy = {
  title: string;
  intro: string;
  addTitle: string;
  name: string;
  clientNumber: string;
  bankName: string;
  reference: string;
  add: string;
  adding: string;
  added: string;
  listTitle: string;
  empty: string;
  ready: string;
  cooling: string;
  blocked: string;
  remove: string;
  created: string;
  lastUsed: string;
  transfer: {
    saved: string;
    /** Placeholder of the recipient picker. */
    choose: string;
    /** Group heading for clients that are not in the address book. */
    others: string;
    coolingOption: string;
    empty: string;
    manage: string;
  };
  errors: Record<string, string>;
};

const en: BeneficiaryCopy = {
  title: "Transfer address book",
  intro: "Saved payees can be chosen when you submit a transfer instruction.",
  addTitle: "Add a payee",
  name: "Payee name",
  clientNumber: "Client number",
  bankName: "Bank (optional)",
  reference: "Reference (optional)",
  add: "Add payee",
  adding: "Adding…",
  added: "Payee saved. It becomes usable after a 24-hour cooling period.",
  listTitle: "Saved payees",
  empty: "No payees saved yet.",
  ready: "Ready to use",
  cooling: "Cooling period",
  blocked: "Blocked",
  remove: "Remove",
  created: "Added",
  lastUsed: "Last used",
  transfer: {
    saved: "Saved payees",
    choose: "Select a recipient",
    others: "Other clients",
    coolingOption: "still cooling down",
    empty: "No saved payee yet.",
    manage: "Add a payee"
  },
  errors: {
    REQUIRED: "Enter the payee name and client number.",
    RECIPIENT_NOT_FOUND: "No client exists with that client number.",
    SAME_ACCOUNT: "You cannot add your own account.",
    BENEFICIARY_DUPLICATE: "That client number is already in the address book.",
    BENEFICIARY_NOT_READY: "This payee is still in its 24-hour cooling period.",
    BENEFICIARY_BLOCKED: "This payee is blocked.",
    BENEFICIARY_REQUIRES_DATABASE: "The address book requires a database-backed deployment.",
    GENERIC: "Action failed. Please try again."
  }
};

const zh: BeneficiaryCopy = {
  title: "转账地址簿",
  intro: "保存的收款地址可在提交转账指令时直接选择。",
  addTitle: "添加收款地址",
  name: "收款人姓名",
  clientNumber: "客户号",
  bankName: "开户银行（可选）",
  reference: "备注（可选）",
  add: "添加地址",
  adding: "添加中…",
  added: "地址已保存，24 小时冷静期后可用。",
  listTitle: "已保存地址",
  empty: "地址簿为空。",
  ready: "可用",
  cooling: "冷静期",
  blocked: "已停用",
  remove: "移除",
  created: "添加时间",
  lastUsed: "最近使用",
  transfer: {
    saved: "地址簿",
    choose: "选择收款人",
    others: "其他客户",
    coolingOption: "冷静期未结束",
    empty: "地址簿为空。",
    manage: "添加地址"
  },
  errors: {
    REQUIRED: "请填写收款人姓名与客户号。",
    RECIPIENT_NOT_FOUND: "该客户号不存在。",
    SAME_ACCOUNT: "不能添加自己的账户。",
    BENEFICIARY_DUPLICATE: "该客户号已在地址簿中。",
    BENEFICIARY_NOT_READY: "该收款地址仍在 24 小时冷静期内。",
    BENEFICIARY_BLOCKED: "该收款地址已停用。",
    BENEFICIARY_REQUIRES_DATABASE: "转账地址簿需要数据库支持。",
    GENERIC: "操作失败，请重试。"
  }
};

const ja: BeneficiaryCopy = {
  title: "振込先アドレス帳",
  intro: "保存した振込先は送金指示の提出時に選択できます。",
  addTitle: "振込先を追加",
  name: "受取人名",
  clientNumber: "顧客番号",
  bankName: "銀行（任意）",
  reference: "参照（任意）",
  add: "振込先を追加",
  adding: "追加中…",
  added: "振込先を保存しました。24 時間のクーリング期間後に利用できます。",
  listTitle: "保存済み振込先",
  empty: "アドレス帳はまだ空です。",
  ready: "利用可能",
  cooling: "クーリング期間",
  blocked: "ブロック済み",
  remove: "削除",
  created: "追加日",
  lastUsed: "最終利用",
  transfer: {
    saved: "保存済み振込先",
    choose: "振込先を選択",
    others: "その他の顧客",
    coolingOption: "クーリング期間中",
    empty: "保存済みの振込先はまだありません。",
    manage: "振込先を追加"
  },
  errors: {
    REQUIRED: "受取人名と顧客番号を入力してください。",
    RECIPIENT_NOT_FOUND: "その顧客番号は存在しません。",
    SAME_ACCOUNT: "自分の口座は追加できません。",
    BENEFICIARY_DUPLICATE: "その顧客番号は既にアドレス帳にあります。",
    BENEFICIARY_NOT_READY: "この振込先はまだ 24 時間のクーリング期間中です。",
    BENEFICIARY_BLOCKED: "この振込先はブロックされています。",
    BENEFICIARY_REQUIRES_DATABASE: "振込先アドレス帳にはデータベースが必要です。",
    GENERIC: "処理に失敗しました。もう一度お試しください。"
  }
};

const es: BeneficiaryCopy = {
  title: "Agenda de transferencias",
  intro: "Los destinatarios guardados se pueden elegir al enviar una transferencia.",
  addTitle: "Añadir destinatario",
  name: "Nombre del destinatario",
  clientNumber: "Número de cliente",
  bankName: "Banco (opcional)",
  reference: "Referencia (opcional)",
  add: "Añadir destinatario",
  adding: "Añadiendo…",
  added: "Destinatario guardado. Estará disponible tras 24 horas de enfriamiento.",
  listTitle: "Destinatarios guardados",
  empty: "La agenda está vacía.",
  ready: "Disponible",
  cooling: "Enfriamiento",
  blocked: "Bloqueado",
  remove: "Eliminar",
  created: "Añadido",
  lastUsed: "Último uso",
  transfer: {
    saved: "Destinatarios guardados",
    choose: "Selecciona un destinatario",
    others: "Otros clientes",
    coolingOption: "en enfriamiento",
    empty: "Aún no hay destinatarios guardados.",
    manage: "Añadir destinatario"
  },
  errors: {
    REQUIRED: "Introduzca el nombre y el número de cliente.",
    RECIPIENT_NOT_FOUND: "No existe ningún cliente con ese número.",
    SAME_ACCOUNT: "No puede añadir su propia cuenta.",
    BENEFICIARY_DUPLICATE: "Ese número ya está en la agenda.",
    BENEFICIARY_NOT_READY: "Este destinatario sigue en el periodo de enfriamiento de 24 horas.",
    BENEFICIARY_BLOCKED: "Este destinatario está bloqueado.",
    BENEFICIARY_REQUIRES_DATABASE: "La agenda de transferencias requiere base de datos.",
    GENERIC: "La operación ha fallado. Inténtelo de nuevo."
  }
};

const COPIES: Record<string, BeneficiaryCopy> = { en, zh, ja, es };

export function beneficiaryCopyFor(locale: string): BeneficiaryCopy {
  return COPIES[locale] ?? en;
}
