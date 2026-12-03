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
    manual: string;
    coolingOption: string;
    empty: string;
    manage: string;
    blockedOption: string;
  };
  errors: Record<string, string>;
};

const en: BeneficiaryCopy = {
  title: "Beneficiaries",
  intro: "Saved payees can be used when you submit a transfer instruction.",
  addTitle: "Add a beneficiary",
  name: "Beneficiary name",
  clientNumber: "Client number",
  bankName: "Bank (optional)",
  reference: "Reference (optional)",
  add: "Add beneficiary",
  adding: "Adding…",
  added: "Beneficiary saved. It becomes usable after a 24-hour cooling period.",
  listTitle: "Saved beneficiaries",
  empty: "No beneficiaries saved yet.",
  ready: "Ready to use",
  cooling: "Cooling period",
  blocked: "Blocked",
  remove: "Remove",
  created: "Added",
  lastUsed: "Last used",
  transfer: {
    saved: "Saved beneficiary",
    manual: "Enter a client number manually",
    coolingOption: "still cooling down",
    empty: "No saved beneficiary yet.",
    manage: "Add a beneficiary",
    blockedOption: "blocked"
  },
  errors: {
    REQUIRED: "Enter the beneficiary name and client number.",
    RECIPIENT_NOT_FOUND: "No client exists with that client number.",
    SAME_ACCOUNT: "You cannot add your own account.",
    BENEFICIARY_DUPLICATE: "That client number is already saved.",
    BENEFICIARY_NOT_READY: "This beneficiary is still in its 24-hour cooling period.",
    BENEFICIARY_BLOCKED: "This beneficiary is blocked.",
    BENEFICIARY_REQUIRES_DATABASE: "Beneficiaries require a database-backed deployment.",
    GENERIC: "Action failed. Please try again."
  }
};

const zh: BeneficiaryCopy = {
  title: "受益人",
  intro: "保存的收款人可在提交转账指令时直接选择。",
  addTitle: "添加受益人",
  name: "受益人姓名",
  clientNumber: "客户号",
  bankName: "开户银行（可选）",
  reference: "备注（可选）",
  add: "添加受益人",
  adding: "添加中…",
  added: "受益人已保存，24 小时冷静期后可用。",
  listTitle: "已保存受益人",
  empty: "尚未保存任何受益人。",
  ready: "可用",
  cooling: "冷静期",
  blocked: "已停用",
  remove: "移除",
  created: "添加时间",
  lastUsed: "最近使用",
  transfer: {
    saved: "已保存受益人",
    manual: "手动输入客户号",
    coolingOption: "冷静期未结束",
    empty: "还没有保存的受益人。",
    manage: "添加受益人",
    blockedOption: "已停用"
  },
  errors: {
    REQUIRED: "请填写受益人姓名与客户号。",
    RECIPIENT_NOT_FOUND: "该客户号不存在。",
    SAME_ACCOUNT: "不能添加自己的账户。",
    BENEFICIARY_DUPLICATE: "该客户号已保存。",
    BENEFICIARY_NOT_READY: "该受益人仍在 24 小时冷静期内。",
    BENEFICIARY_BLOCKED: "该受益人已停用。",
    BENEFICIARY_REQUIRES_DATABASE: "受益人功能需要数据库支持。",
    GENERIC: "操作失败，请重试。"
  }
};

const ja: BeneficiaryCopy = {
  title: "受取人",
  intro: "保存した受取人は送金指示の提出時に選択できます。",
  addTitle: "受取人を追加",
  name: "受取人名",
  clientNumber: "顧客番号",
  bankName: "銀行（任意）",
  reference: "参照（任意）",
  add: "受取人を追加",
  adding: "追加中…",
  added: "受取人を保存しました。24 時間のクーリング期間後に利用できます。",
  listTitle: "保存済み受取人",
  empty: "受取人はまだありません。",
  ready: "利用可能",
  cooling: "クーリング期間",
  blocked: "ブロック済み",
  remove: "削除",
  created: "追加日",
  lastUsed: "最終利用",
  transfer: {
    saved: "保存済み受取人",
    manual: "顧客番号を手入力",
    coolingOption: "クーリング期間中",
    empty: "保存済みの受取人はまだありません。",
    manage: "受取人を追加",
    blockedOption: "利用停止中"
  },
  errors: {
    REQUIRED: "受取人名と顧客番号を入力してください。",
    RECIPIENT_NOT_FOUND: "その顧客番号は存在しません。",
    SAME_ACCOUNT: "自分の口座は追加できません。",
    BENEFICIARY_DUPLICATE: "その顧客番号は既に保存されています。",
    BENEFICIARY_NOT_READY: "この受取人はまだ 24 時間のクーリング期間中です。",
    BENEFICIARY_BLOCKED: "この受取人はブロックされています。",
    BENEFICIARY_REQUIRES_DATABASE: "受取人機能にはデータベースが必要です。",
    GENERIC: "処理に失敗しました。もう一度お試しください。"
  }
};

const es: BeneficiaryCopy = {
  title: "Beneficiarios",
  intro: "Los beneficiarios guardados se pueden elegir al enviar una transferencia.",
  addTitle: "Añadir beneficiario",
  name: "Nombre del beneficiario",
  clientNumber: "Número de cliente",
  bankName: "Banco (opcional)",
  reference: "Referencia (opcional)",
  add: "Añadir beneficiario",
  adding: "Añadiendo…",
  added: "Beneficiario guardado. Estará disponible tras 24 horas de enfriamiento.",
  listTitle: "Beneficiarios guardados",
  empty: "Todavía no hay beneficiarios.",
  ready: "Disponible",
  cooling: "Enfriamiento",
  blocked: "Bloqueado",
  remove: "Eliminar",
  created: "Añadido",
  lastUsed: "Último uso",
  transfer: {
    saved: "Beneficiario guardado",
    manual: "Introducir número de cliente",
    coolingOption: "en enfriamiento",
    empty: "Aún no hay beneficiarios guardados.",
    manage: "Añadir beneficiario",
    blockedOption: "bloqueado"
  },
  errors: {
    REQUIRED: "Introduzca el nombre y el número de cliente.",
    RECIPIENT_NOT_FOUND: "No existe ningún cliente con ese número.",
    SAME_ACCOUNT: "No puede añadir su propia cuenta.",
    BENEFICIARY_DUPLICATE: "Ese número ya está guardado.",
    BENEFICIARY_NOT_READY: "Este beneficiario sigue en el periodo de enfriamiento de 24 horas.",
    BENEFICIARY_BLOCKED: "Este beneficiario está bloqueado.",
    BENEFICIARY_REQUIRES_DATABASE: "Los beneficiarios requieren base de datos.",
    GENERIC: "La operación ha fallado. Inténtelo de nuevo."
  }
};

const COPIES: Record<string, BeneficiaryCopy> = { en, zh, ja, es };

export function beneficiaryCopyFor(locale: string): BeneficiaryCopy {
  return COPIES[locale] ?? en;
}
