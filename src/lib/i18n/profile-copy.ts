import type { Locale } from "@/lib/i18n/messages/en";

/**
 * Copy for the client profile page.
 *
 * The page answers three questions and nothing else: who am I, how do I get in
 * touch and stay verified, and who is looking after me. Delivery and language
 * preferences live in Settings, so there is no preference copy here.
 */

export type ProfileCopy = {
  eyebrow: string;
  title: string;
  /** Heading for the read-only record panel, distinct from the page title. */
  recordTitle: string;
  subtitle: string;
  clientSince: string;
  /** "{count} items to complete:" shown above the onboarding shortcuts. */
  pendingSteps: string;
  pendingSeparator: string;
  policyNote: string;
  dataNoteTitle: string;
  dataNoteBody: string;
  sections: Record<string, string>;
  sectionNotes: Record<string, string>;
  fieldLabels: Record<string, string>;
  values: Record<string, string>;
  tags: {
    kyc: string;
    risk: string;
    supportAgent: string;
    accountsRestricted: string;
    tradingRestricted: string;
  };
  onboarding: {
    title: string;
    body: string;
    step: string;
    kycTitle: string;
    kycBody: string;
    kycCta: string;
    riskTitle: string;
    riskBody: string;
    riskCta: string;
    detailsTitle: string;
    detailsBody: string;
    detailsCta: string;
    supportAgentTitle: string;
    supportAgentBody: string;
    supportAgentCta: string;
  };
  actions: {
    add: string;
    requestChange: string;
    managePreferences: string;
    readOnly: string;
    viewMessages: string;
    close: string;
  };
  change: {
    title: string;
    completeTitle: string;
    intro: string;
    completeIntro: string;
    field: string;
    current: string;
    newValue: string;
    reason: string;
    submit: string;
    completeSubmit: string;
    cancel: string;
    success: string;
    error: string;
    newValuePlaceholder: string;
    reasonPlaceholder: string;
    consent: string;
  };
};

const en: ProfileCopy = {
  eyebrow: "Client portal · Profile",
  title: "Profile",
  recordTitle: "Profile record",
  subtitle: "Identity, contact and service details held for {clientNumber}.",
  clientSince: "Client since {date}",
  pendingSteps: "{count} items to complete:",
  pendingSeparator: ", ",
  policyNote:
    "Read-only fields come from the bank record. Fields you have not completed can be added here; changes to information already on file are sent to your dedicated support team for verification before the record is updated.",
  dataNoteTitle: "How your details are handled",
  dataNoteBody:
    "Identity documents and contact details are held in the encrypted document archive. Statutory identity data is only updated after your dedicated support team verifies the supporting documents; a request sent from this page does not change the bank record immediately.",
  sections: {
    Identity: "Personal information",
    Contact: "Contact details",
    Compliance: "Compliance and verification",
    Relationship: "Relationship and service team"
  },
  sectionNotes: {
    Identity: "Statutory identity used for verification and tax reporting.",
    Contact: "How we reach you. Delivery preferences are managed in Settings.",
    Compliance: "Verification, suitability and source-of-funds records.",
    Relationship: "Your client number, tier and the team looking after you."
  },
  fieldLabels: {
    "Full name": "Full name",
    "Date of birth": "Date of birth",
    Nationality: "Nationality",
    "Country of residence": "Country of residence",
    Email: "Email",
    Mobile: "Mobile",
    "Client number": "Client number",
    "Relationship since": "Relationship since",
    "Support agent": "Support agent",
    "Service tier": "Service tier",
    "KYC status": "Identity verification",
    "KYC review due": "Next review",
    "Risk profile": "Risk profile",
    "Source of funds": "Source of funds"
  },
  values: {
    "Not provided": "Not provided",
    "Not assigned": "Not assigned",
    "Pending assignment": "Pending assignment",
    "Not assessed": "Not assessed",
    "Not started": "Not started",
    "Pending review": "Pending review",
    "Verified": "Verified",
    "Rejected": "Rejected",
    "Secure message": "Secure message",
    "Provided on request": "Provided on request",
    "To be provided": "To be provided during onboarding",
    Restricted: "Restricted",
    "Private Client": "Private Client",
    "Balanced · 4 of 7": "Balanced · 4 of 7",
    English: "English",
    "Chinese (Simplified)": "Chinese (Simplified)",
    "中文（简体）": "Chinese (Simplified)",
    "日本語": "Japanese",
    "Español": "Spanish"
  },
  tags: {
    kyc: "KYC",
    risk: "Risk",
    supportAgent: "Dedicated support",
    accountsRestricted: "Accounts",
    tradingRestricted: "Trading"
  },
  onboarding: {
    title: "Finish setting up your account",
    body: "These steps unlock transfers and investment services. Your client support team can help with any of them.",
    step: "Step {index}",
    kycTitle: "Verify your identity",
    kycBody: "Send your identification document so your dedicated support team can complete verification.",
    kycCta: "Go to onboarding support",
    riskTitle: "Complete the risk assessment",
    riskBody: "Suitability is recorded before products can be recommended or purchased.",
    riskCta: "Arrange the assessment",
    detailsTitle: "Complete your details",
    detailsBody: "Missing information delays statements and service requests.",
    detailsCta: "Review missing details",
    supportAgentTitle: "Your dedicated support agent will be assigned",
    supportAgentBody: "A dedicated support agent is assigned as onboarding completes. Until then, client support handles your requests and replies in secure messages.",
    supportAgentCta: "Message your support agent"
  },
  actions: {
    add: "Add",
    requestChange: "Request change",
    managePreferences: "Manage in Settings",
    readOnly: "Read-only",
    viewMessages: "Open secure messages",
    close: "Close"
  },
  change: {
    title: "Request a profile change",
    completeTitle: "Complete this detail",
    intro:
      "This request is sent as a secure message. Your dedicated support team verifies supporting documents before the bank record changes.",
    completeIntro:
      "This detail is not on file yet. Send it as a secure message and your dedicated support team will add it to the record once verified.",
    field: "Field",
    current: "Current value",
    newValue: "Requested value",
    reason: "Reason / supporting document",
    submit: "Submit request",
    completeSubmit: "Send details",
    cancel: "Cancel",
    success: "Request submitted. Your dedicated support team can see it in secure messages.",
    error: "The request could not be sent. Please try again.",
    newValuePlaceholder: "Enter the value",
    reasonPlaceholder: "Add a note and mention any supporting document",
    consent: "I understand this is a request, not an immediate change."
  }
};

const zh: ProfileCopy = {
  eyebrow: "客户门户 · 资料",
  title: "个人资料",
  recordTitle: "资料记录",
  subtitle: "以下为 {clientNumber} 的身份、联系方式与服务信息。",
  clientSince: "建立关系时间：{date}",
  pendingSteps: "{count} 项待完成：",
  pendingSeparator: "、",
  policyNote:
    "只读字段来自银行记录。尚未填写的字段可在此补充；已登记信息的变更将以安全消息提交，经专属客服团队核验后才会更新银行记录。",
  dataNoteTitle: "资料保管方式",
  dataNoteBody:
    "身份证件与联系方式保存在加密文档档案中。法定身份信息仅会在专属客服团队核验证明材料后更新；本页提交的申请不会立即修改银行记录。",
  sections: {
    Identity: "个人信息",
    Contact: "联系方式",
    Compliance: "合规与身份核验",
    Relationship: "客户关系与服务团队"
  },
  sectionNotes: {
    Identity: "用于身份核验与税务申报的法定身份信息。",
    Contact: "我们与您联系的方式；送达偏好请在“设置”中管理。",
    Compliance: "身份核验、适当性评估与资金来源记录。",
    Relationship: "客户编号、客户层级与负责服务您的团队。"
  },
  fieldLabels: {
    "Full name": "姓名",
    "Date of birth": "出生日期",
    Nationality: "国籍",
    "Country of residence": "居住国家/地区",
    Email: "电子邮箱",
    Mobile: "手机号码",
    "Client number": "客户编号",
    "Relationship since": "建立关系时间",
    "Support agent": "专属客服",
    "Service tier": "客户层级",
    "KYC status": "身份核验状态",
    "KYC review due": "下次复核",
    "Risk profile": "风险承受能力",
    "Source of funds": "资金来源"
  },
  values: {
    "Not provided": "未提供",
    "Not assigned": "未分配",
    "Pending assignment": "待分配",
    "Not assessed": "未评估",
    "Not started": "尚未开始",
    "Pending review": "审核中",
    "Verified": "已通过",
    "Rejected": "未通过",
    "Secure message": "安全消息",
    "Provided on request": "按需提供",
    "To be provided": "开户过程中提供",
    Restricted: "受限",
    "Private Client": "私人银行客户",
    Premium: "优选客户",
    "Private Wealth": "私人财富",
    "Family Office": "家族办公室",
    "Balanced · 4 of 7": "稳健型 · 4/7",
    English: "英语",
    "Chinese (Simplified)": "中文（简体）",
    "中文（简体）": "中文（简体）",
    "日本語": "日语",
    "Español": "西班牙语"
  },
  tags: {
    kyc: "KYC",
    risk: "风险",
    supportAgent: "专属客服",
    accountsRestricted: "账户",
    tradingRestricted: "交易"
  },
  onboarding: {
    title: "完成开户设置",
    body: "以下步骤完成后即可使用转账与投资服务。如需协助，可随时联系客户支持团队。",
    step: "第 {index} 步",
    kycTitle: "完成身份核验",
    kycBody: "请提交身份证件，专属客服团队将据此完成核验。",
    kycCta: "前往开户支持",
    riskTitle: "完成风险测评",
    riskBody: "在记录风险承受能力之前，产品推荐与申购暂不可用。",
    riskCta: "预约风险测评",
    detailsTitle: "补全个人信息",
    detailsBody: "信息缺失会影响对账单送达与业务办理。",
    detailsCta: "查看待补字段",
    supportAgentTitle: "专属客服将在开户后分配",
    supportAgentBody: "专属客服会在开户流程完成后指派。在此之前，由客户支持团队受理您的请求并通过安全消息回复。",
    supportAgentCta: "联系客户支持"
  },
  actions: {
    add: "补充",
    requestChange: "申请变更",
    managePreferences: "在设置中管理",
    readOnly: "只读",
    viewMessages: "打开安全消息",
    close: "关闭"
  },
  change: {
    title: "提交资料变更申请",
    completeTitle: "补充此项信息",
    intro: "申请将以安全消息提交；专属客服团队核验证明材料后，才会更新银行记录。",
    completeIntro: "该项信息尚未登记。请以安全消息提交，专属客服团队核验后会补入记录。",
    field: "字段",
    current: "当前值",
    newValue: "拟填写内容",
    reason: "说明 / 证明材料",
    submit: "提交申请",
    completeSubmit: "提交信息",
    cancel: "取消",
    success: "已提交，专属客服团队可在安全消息中查看。",
    error: "提交失败，请稍后重试。",
    newValuePlaceholder: "请输入内容",
    reasonPlaceholder: "请说明情况，并注明可提供的证明文件",
    consent: "我理解这是变更申请，不会立即修改银行记录。"
  }
};

const ja: ProfileCopy = {
  eyebrow: "クライアントポータル · プロフィール",
  title: "プロフィール",
  recordTitle: "プロフィール記録",
  subtitle: "{clientNumber} のお客さま情報（本人確認・連絡先・サービス内容）。",
  clientSince: "お取引開始 {date}",
  pendingSteps: "{count} 件の未完了項目：",
  pendingSeparator: "、",
  policyNote:
    "読み取り専用の項目は銀行記録に基づきます。未入力の項目はここで追加できます。登録済み情報の変更はセキュアメッセージで申請し、専任サポートチームの確認後に記録が更新されます。",
  dataNoteTitle: "お客さま情報の取り扱い",
  dataNoteBody:
    "本人確認書類と連絡先は暗号化された書類保管庫に保存されます。法定の本人確認情報は、専任サポートチームが証明書類を確認した後にのみ更新されます。このページからの申請は銀行記録を直ちに変更するものではありません。",
  sections: {
    Identity: "個人情報",
    Contact: "連絡先",
    Compliance: "コンプライアンスと本人確認",
    Relationship: "お取引とサービス担当"
  },
  sectionNotes: {
    Identity: "本人確認および税務報告に使用する法定情報。",
    Contact: "ご連絡方法。配信設定は「設定」で管理します。",
    Compliance: "本人確認、適合性、資金源の記録。",
    Relationship: "お客さま番号、サービス階層、担当チーム。"
  },
  fieldLabels: {
    "Full name": "氏名",
    "Date of birth": "生年月日",
    Nationality: "国籍",
    "Country of residence": "居住国",
    Email: "メールアドレス",
    Mobile: "携帯電話",
    "Client number": "お客さま番号",
    "Relationship since": "お取引開始",
    "Support agent": "専任サポート",
    "Service tier": "サービス階層",
    "KYC status": "本人確認状況",
    "KYC review due": "次回確認",
    "Risk profile": "リスク許容度",
    "Source of funds": "資金源"
  },
  values: {
    "Not provided": "未提供",
    "Not assigned": "未割当",
    "Pending assignment": "割当待ち",
    "Not assessed": "未評価",
    "Not started": "未開始",
    "Pending review": "審査中",
    Verified: "確認済み",
    Rejected: "否認",
    "Secure message": "セキュアメッセージ",
    "Provided on request": "要請に応じて提供",
    "To be provided": "口座開設時に提供",
    Restricted: "制限中",
    "Private Client": "プライベートクライアント",
    Premium: "プレミアム",
    "Private Wealth": "プライベートウェルス",
    "Family Office": "ファミリーオフィス",
    "Balanced · 4 of 7": "バランス型 · 7段階中4",
    English: "英語",
    "Chinese (Simplified)": "中国語（簡体字）",
    "中文（简体）": "中国語（簡体字）",
    "日本語": "日本語",
    "Español": "スペイン語"
  },
  tags: {
    kyc: "KYC",
    risk: "リスク",
    supportAgent: "専任サポート",
    accountsRestricted: "口座",
    tradingRestricted: "取引"
  },
  onboarding: {
    title: "口座設定を完了する",
    body: "これらの手続きが完了すると、振込と投資サービスをご利用いただけます。ご不明な点は専任サポートがお手伝いします。",
    step: "ステップ {index}",
    kycTitle: "本人確認を完了する",
    kycBody: "本人確認書類を提出してください。専任サポートが確認を完了します。",
    kycCta: "本人確認サポートへ",
    riskTitle: "リスク評価を完了する",
    riskBody: "商品の推奨・購入前に適合性を記録します。",
    riskCta: "リスク評価を予約",
    detailsTitle: "お客さま情報を補完する",
    detailsBody: "情報が不足すると、明細書の送付や各種申請が遅れます。",
    detailsCta: "未入力項目を確認",
    supportAgentTitle: "専任サポートが割り当てられます",
    supportAgentBody: "口座開設の完了後に専任サポートを割り当てます。それまではサポートチームがセキュアメッセージで対応します。",
    supportAgentCta: "専任サポートにメッセージ"
  },
  actions: {
    add: "追加",
    requestChange: "変更を申請",
    managePreferences: "設定で管理",
    readOnly: "読み取り専用",
    viewMessages: "セキュアメッセージを開く",
    close: "閉じる"
  },
  change: {
    title: "プロフィール変更の申請",
    completeTitle: "この項目を補完",
    intro:
      "この申請はセキュアメッセージとして送信されます。専任サポートが証明書類を確認した後に銀行記録が更新されます。",
    completeIntro:
      "この情報はまだ登録されていません。セキュアメッセージで送信してください。確認後に記録へ追加されます。",
    field: "項目",
    current: "現在の値",
    newValue: "希望する値",
    reason: "理由 / 証明書類",
    submit: "申請を送信",
    completeSubmit: "情報を送信",
    cancel: "キャンセル",
    success: "申請を送信しました。専任サポートがセキュアメッセージで確認できます。",
    error: "送信できませんでした。もう一度お試しください。",
    newValuePlaceholder: "値を入力",
    reasonPlaceholder: "状況と、提出可能な証明書類をご記入ください",
    consent: "これは申請であり、直ちに変更されるものではないことを理解しました。"
  }
};

const es: ProfileCopy = {
  eyebrow: "Portal del cliente · Perfil",
  title: "Perfil",
  recordTitle: "Registro del perfil",
  subtitle: "Datos de identidad, contacto y servicio de {clientNumber}.",
  clientSince: "Cliente desde {date}",
  pendingSteps: "{count} elementos pendientes:",
  pendingSeparator: ", ",
  policyNote:
    "Los campos de solo lectura proceden del registro bancario. Los campos que aún no ha completado pueden añadirse aquí; los cambios en información ya registrada se envían por mensaje seguro para que su equipo de soporte dedicado los verifique antes de actualizar el registro.",
  dataNoteTitle: "Cómo se tratan sus datos",
  dataNoteBody:
    "Los documentos de identidad y los datos de contacto se guardan en el archivo documental cifrado. Los datos de identidad legal solo se actualizan cuando su equipo de soporte dedicado verifica la documentación justificativa; una solicitud enviada desde esta página no modifica el registro bancario de inmediato.",
  sections: {
    Identity: "Información personal",
    Contact: "Datos de contacto",
    Compliance: "Cumplimiento y verificación",
    Relationship: "Relación y equipo de servicio"
  },
  sectionNotes: {
    Identity: "Identidad legal utilizada para la verificación y la declaración fiscal.",
    Contact: "Cómo nos comunicamos con usted. Las preferencias de entrega se gestionan en Ajustes.",
    Compliance: "Registros de verificación, idoneidad y origen de fondos.",
    Relationship: "Su número de cliente, nivel y el equipo que le atiende."
  },
  fieldLabels: {
    "Full name": "Nombre completo",
    "Date of birth": "Fecha de nacimiento",
    Nationality: "Nacionalidad",
    "Country of residence": "País de residencia",
    Email: "Correo electrónico",
    Mobile: "Teléfono móvil",
    "Client number": "Número de cliente",
    "Relationship since": "Cliente desde",
    "Support agent": "Soporte dedicado",
    "Service tier": "Nivel de servicio",
    "KYC status": "Verificación de identidad",
    "KYC review due": "Próxima revisión",
    "Risk profile": "Perfil de riesgo",
    "Source of funds": "Origen de fondos"
  },
  values: {
    "Not provided": "No proporcionado",
    "Not assigned": "No asignado",
    "Pending assignment": "Pendiente de asignación",
    "Not assessed": "No evaluado",
    "Not started": "No iniciado",
    "Pending review": "En revisión",
    Verified: "Verificado",
    Rejected: "Rechazado",
    "Secure message": "Mensaje seguro",
    "Provided on request": "Se proporciona a petición",
    "To be provided": "Se proporcionará durante la apertura",
    Restricted: "Restringido",
    "Private Client": "Cliente privado",
    Premium: "Cliente premium",
    "Private Wealth": "Patrimonio privado",
    "Family Office": "Oficina familiar",
    "Balanced · 4 of 7": "Equilibrado · 4 de 7",
    English: "Inglés",
    "Chinese (Simplified)": "Chino (simplificado)",
    "中文（简体）": "Chino (simplificado)",
    "日本語": "Japonés",
    "Español": "Español"
  },
  tags: {
    kyc: "KYC",
    risk: "Riesgo",
    supportAgent: "Soporte dedicado",
    accountsRestricted: "Cuentas",
    tradingRestricted: "Operativa"
  },
  onboarding: {
    title: "Complete la configuración de su cuenta",
    body: "Estos pasos habilitan las transferencias y los servicios de inversión. Su equipo de soporte dedicado puede ayudarle con cualquiera de ellos.",
    step: "Paso {index}",
    kycTitle: "Verifique su identidad",
    kycBody: "Envíe su documento de identidad para que su equipo de soporte dedicado complete la verificación.",
    kycCta: "Ir al soporte de verificación",
    riskTitle: "Complete la evaluación de riesgo",
    riskBody: "La idoneidad se registra antes de recomendar o adquirir productos.",
    riskCta: "Programar la evaluación",
    detailsTitle: "Complete sus datos",
    detailsBody: "La información incompleta retrasa los extractos y las solicitudes de servicio.",
    detailsCta: "Revisar datos pendientes",
    supportAgentTitle: "Se le asignará un agente de soporte dedicado",
    supportAgentBody: "Se asigna un agente de soporte dedicado al completar la apertura. Hasta entonces, el equipo de soporte atiende sus solicitudes por mensaje seguro.",
    supportAgentCta: "Escribir a su agente de soporte"
  },
  actions: {
    add: "Añadir",
    requestChange: "Solicitar cambio",
    managePreferences: "Gestionar en Ajustes",
    readOnly: "Solo lectura",
    viewMessages: "Abrir mensajes seguros",
    close: "Cerrar"
  },
  change: {
    title: "Solicitar un cambio de perfil",
    completeTitle: "Completar este dato",
    intro:
      "Esta solicitud se envía como mensaje seguro. Su equipo de soporte dedicado verifica la documentación antes de modificar el registro bancario.",
    completeIntro:
      "Este dato aún no consta. Envíelo como mensaje seguro y su equipo de soporte lo añadirá al registro una vez verificado.",
    field: "Campo",
    current: "Valor actual",
    newValue: "Valor solicitado",
    reason: "Motivo / documentación",
    submit: "Enviar solicitud",
    completeSubmit: "Enviar datos",
    cancel: "Cancelar",
    success: "Solicitud enviada. Su equipo de soporte dedicado puede verla en los mensajes seguros.",
    error: "No se pudo enviar la solicitud. Inténtelo de nuevo.",
    newValuePlaceholder: "Introduzca el valor",
    reasonPlaceholder: "Añada una nota e indique cualquier documento justificativo",
    consent: "Entiendo que se trata de una solicitud, no de un cambio inmediato."
  }
};

const profileCopy: Partial<Record<Locale, ProfileCopy>> = { en, zh, ja, es };

export function profileFor(locale: Locale): ProfileCopy {
  return profileCopy[locale] ?? en;
}

export function translateProfileValue(value: string, copy: ProfileCopy): string {
  return copy.values[value] ?? value;
}
