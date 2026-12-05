import type { KycDocumentType, KycStatusValue } from "@/lib/kyc/policy";

/** Client-facing copy for the identity verification flow. */
export type KycCopy = {
  title: string;
  intro: string;
  unavailable: string;
  status: Record<KycStatusValue, string>;
  identity: string;
  address: string;
  required: string;
  identityTitle: string;
  identityCaption: string;
  fullName: string;
  dateOfBirth: string;
  nationality: string;
  countryOfResidence: string;
  saveAction: string;
  saving: string;
  saved: string;
  locked: string;
  uploadTitle: string;
  fileLabel: string;
  typeLabel: string;
  uploadAction: string;
  uploading: string;
  uploaded: string;
  storageUnavailable: string;
  sizeHint: string;
  submitTitle: string;
  submitBody: string;
  submitAction: string;
  /** Shown under the button while the file still needs to be uploaded. */
  submitBlocked: string;
  submitting: string;
  submitted: string;
  documents: string;
  noDocuments: string;
  view: string;
  history: string;
  noHistory: string;
  docType: Record<KycDocumentType, string>;
  docStatus: Record<"UPLOADED" | "APPROVED" | "REJECTED", string>;
  errors: Record<string, string>;

  /* Three-step progress header */
  steps: { identity: string; documents: string; review: string };
  stepDone: string;
  stepCurrent: string;
  stepUpcoming: string;
  progressCaption: string;
  /** One line telling the client what happens next in the current status. */
  statusNote: Record<KycStatusValue, string>;

  /* Requirements checklist */
  requirementsTitle: string;
  requirementsCaption: string;
  requirementIdentity: string;
  requirementAddress: string;
  requirementFormat: string;
  requirementSize: string;
  requirementDone: string;
  requirementMissing: string;

  /* Upload panel */
  uploadPanelNote: string;
  picker: {
    choose: string;
    change: string;
    empty: string;
    drop: string;
    remove: string;
    formats: string;
    selected: string;
  };
  invalidType: string;
  invalidSize: string;

  /* Lists and support entry point */
  documentsCaption: string;
  uploadedOn: string;
  uploadedAt: string;
  historyCaption: string;
  supportTitle: string;
  supportBody: string;
  supportCta: string;
};

const DOC_TYPES_EN: Record<KycDocumentType, string> = {
  PASSPORT: "Passport",
  NATIONAL_ID: "National ID",
  DRIVING_LICENCE: "Driving licence",
  PROOF_OF_ADDRESS: "Proof of address",
  SELFIE: "Selfie",
  SOURCE_OF_FUNDS: "Source of funds",
  OTHER: "Other"
};

const en: KycCopy = {
  title: "Identity verification",
  intro: "Upload one identity document and one proof of address, then submit for review.",
  unavailable: "Identity verification is temporarily unavailable on this deployment.",
  status: {
    NOT_STARTED: "Not started",
    DRAFT: "In progress",
    SUBMITTED: "Submitted",
    UNDER_REVIEW: "Under review",
    ADDITIONAL_INFORMATION_REQUIRED: "Additional information required",
    APPROVED: "Verified",
    REJECTED: "Rejected",
    EXPIRED: "Expired"
  },
  identity: "Identity document",
  address: "Proof of address",
  required: "Required",
  identityTitle: "Your details",
  identityCaption: "Must match the document you upload.",
  fullName: "Full name",
  dateOfBirth: "Date of birth",
  nationality: "Nationality",
  countryOfResidence: "Country of residence",
  saveAction: "Save details",
  saving: "Saving…",
  saved: "Details saved.",
  locked: "Submitted — these details can no longer be changed.",
  uploadTitle: "Add a document",
  fileLabel: "File",
  typeLabel: "Document type",
  uploadAction: "Upload",
  uploading: "Uploading…",
  uploaded: "Document uploaded.",
  storageUnavailable: "Document storage is not configured on this deployment. Contact your dedicated support agent.",
  sizeHint: "PDF, JPEG, PNG or WebP, up to 8 MB.",
  submitTitle: "Submit for review",
  submitBody: "Your dedicated support team reviews the documents and may request additional information.",
  submitAction: "Submit for review",
  submitBlocked: "Upload both documents above, then submit for review.",
  submitting: "Submitting…",
  submitted: "Submitted. Your dedicated support team will review it.",
  documents: "Your documents",
  noDocuments: "No documents uploaded yet.",
  view: "View",
  history: "Review history",
  noHistory: "No decisions yet.",
  docType: DOC_TYPES_EN,
  docStatus: { UPLOADED: "Awaiting review", APPROVED: "Accepted", REJECTED: "Rejected" },
  errors: {
    KYC_NO_DOCUMENTS: "Upload at least one document first.",
    KYC_LOCKED: "Submitted — these details can no longer be changed.",
    KYC_IDENTITY_REQUIRED: "Fill in the date of birth, nationality and country of residence.",
    KYC_MISSING_IDENTITY: "An identity document is required.",
    KYC_MISSING_ADDRESS: "A proof of address is required.",
    KYC_INVALID_STATUS: "This action is not available at the current stage.",
    UNSUPPORTED_TYPE: "Use PDF, JPEG, PNG or WebP.",
    FILE_TOO_LARGE: "The file is larger than 8 MB.",
    UPLOAD_FAILED: "Upload failed. Please try again.",
    STORAGE_NOT_CONFIGURED: "Document storage is not configured."
  },
  steps: { identity: "Your details", documents: "Documents", review: "Review" },
  stepDone: "Complete",
  stepCurrent: "In progress",
  stepUpcoming: "Not started",
  progressCaption: "Three steps to full verification.",
  statusNote: {
    NOT_STARTED: "Add your details and both documents, then submit them for review.",
    DRAFT: "Your details are saved. Upload the required documents and submit for review.",
    SUBMITTED: "Submitted. The review team has been notified and will pick this up shortly.",
    UNDER_REVIEW: "The review team is checking your documents. We will message you if anything else is needed.",
    ADDITIONAL_INFORMATION_REQUIRED: "More information is needed. Check the review history below and upload the missing item.",
    APPROVED: "Identity verified. All account services are available.",
    REJECTED: "The documents were not accepted. Check the review history, then upload new copies.",
    EXPIRED: "A document has expired. Upload a current copy to keep your account fully available."
  },
  requirementsTitle: "What we need",
  requirementsCaption: "Both documents are required before the file goes to review.",
  requirementIdentity: "One identity document — passport, national ID or driving licence",
  requirementAddress: "One proof of address issued in the last three months",
  requirementFormat: "PDF, JPG, PNG or WebP",
  requirementSize: "Up to 8 MB per file",
  requirementDone: "Uploaded",
  requirementMissing: "Required",
  uploadPanelNote: "Files are encrypted in transit and visible only to your review team.",
  picker: {
    choose: "Choose a file",
    change: "Replace",
    empty: "No file selected",
    drop: "or drop it here",
    remove: "Remove file",
    formats: "PDF, JPG, PNG or WebP · up to 8 MB",
    selected: "Ready to upload"
  },
  invalidType: "Use a PDF, JPG, PNG or WebP file.",
  invalidSize: "The file is larger than 8 MB. Compress it and try again.",
  documentsCaption: "Every file you have sent for review.",
  uploadedOn: "Uploaded {date}",
  uploadedAt: "Uploaded",
  historyCaption: "Status changes recorded by the bank.",
  supportTitle: "Need a hand?",
  supportBody: "Your dedicated support team can confirm which document we can accept.",
  supportCta: "Message support"
};

const DOC_TYPES_ZH: Record<KycDocumentType, string> = {
  PASSPORT: "护照",
  NATIONAL_ID: "身份证",
  DRIVING_LICENCE: "驾驶证",
  PROOF_OF_ADDRESS: "地址证明",
  SELFIE: "自拍",
  SOURCE_OF_FUNDS: "资金来源证明",
  OTHER: "其他"
};

const zh: KycCopy = {
  title: "身份验证",
  intro: "请上传一份身份证明和一份地址证明，然后提交审核。",
  unavailable: "身份验证当前暂不可用，请联系客户经理。",
  status: {
    NOT_STARTED: "未开始",
    DRAFT: "进行中",
    SUBMITTED: "已提交",
    UNDER_REVIEW: "审核中",
    ADDITIONAL_INFORMATION_REQUIRED: "需要补充材料",
    APPROVED: "已通过",
    REJECTED: "已驳回",
    EXPIRED: "已过期"
  },
  identity: "身份证明",
  address: "地址证明",
  required: "必需",
  identityTitle: "身份信息",
  identityCaption: "请与您上传的证件信息保持一致。",
  fullName: "姓名",
  dateOfBirth: "出生日期",
  nationality: "国籍",
  countryOfResidence: "居住国家/地区",
  saveAction: "保存信息",
  saving: "保存中…",
  saved: "信息已保存。",
  locked: "已提交，资料不可更改。",
  uploadTitle: "添加文件",
  fileLabel: "文件",
  typeLabel: "文件类型",
  uploadAction: "上传",
  uploading: "上传中…",
  uploaded: "文件已上传。",
  storageUnavailable: "当前部署未配置文件存储，请联系客户经理。",
  sizeHint: "支持 PDF、JPEG、PNG、WebP，最大 8 MB。",
  submitTitle: "提交审核",
  submitBody: "客户关系团队会审核文件，必要时可能要求补充材料。",
  submitAction: "提交审核",
  submitBlocked: "请先上传上述两份文件，再提交审核。",
  submitting: "提交中…",
  submitted: "已提交，客户关系团队将尽快审核。",
  documents: "已上传文件",
  noDocuments: "尚未上传文件。",
  view: "查看",
  history: "审核记录",
  noHistory: "暂无审核记录。",
  docType: DOC_TYPES_ZH,
  docStatus: { UPLOADED: "待审核", APPROVED: "已接受", REJECTED: "已驳回" },
  errors: {
    KYC_NO_DOCUMENTS: "请先上传至少一份文件。",
    KYC_LOCKED: "已提交，资料不可更改。",
    KYC_IDENTITY_REQUIRED: "请填写出生日期、国籍与居住国家/地区。",
    KYC_MISSING_IDENTITY: "需要一份身份证明。",
    KYC_MISSING_ADDRESS: "需要一份地址证明。",
    KYC_INVALID_STATUS: "当前阶段无法执行该操作。",
    UNSUPPORTED_TYPE: "请使用 PDF、JPEG、PNG 或 WebP。",
    FILE_TOO_LARGE: "文件超过 8 MB。",
    UPLOAD_FAILED: "上传失败，请重试。",
    STORAGE_NOT_CONFIGURED: "未配置文件存储。"
  },
  steps: { identity: "身份信息", documents: "上传文件", review: "提交审核" },
  stepDone: "已完成",
  stepCurrent: "进行中",
  stepUpcoming: "未开始",
  progressCaption: "三步完成身份验证。",
  statusNote: {
    NOT_STARTED: "请填写身份信息并上传两份文件，然后提交审核。",
    DRAFT: "身份信息已保存。请上传所需文件并提交审核。",
    SUBMITTED: "已提交，审核团队已收到申请，将尽快受理。",
    UNDER_REVIEW: "审核团队正在核验您的文件。如需补充材料，我们会通过安全消息联系您。",
    ADDITIONAL_INFORMATION_REQUIRED: "需要补充材料。请查看下方审核记录，并上传缺失的文件。",
    APPROVED: "身份验证已通过，账户服务已全部开放。",
    REJECTED: "文件未通过审核。请查看审核记录后重新上传。",
    EXPIRED: "证件已过期，请上传有效期内的新证件，以免影响账户使用。"
  },
  requirementsTitle: "所需材料",
  requirementsCaption: "身份证明与地址证明各一份，齐备后方可提交审核。",
  requirementIdentity: "一份身份证明：护照、身份证或驾驶证",
  requirementAddress: "一份近三个月内出具的地址证明",
  requirementFormat: "PDF、JPG、PNG 或 WebP",
  requirementSize: "单个文件不超过 8 MB",
  requirementDone: "已上传",
  requirementMissing: "待上传",
  uploadPanelNote: "文件全程加密传输，仅审核团队可见。",
  picker: {
    choose: "选择文件",
    change: "重新选择",
    empty: "尚未选择文件",
    drop: "也可拖拽到此处",
    remove: "移除文件",
    formats: "PDF、JPG、PNG 或 WebP · 最大 8 MB",
    selected: "待上传"
  },
  invalidType: "请选择 PDF、JPG、PNG 或 WebP 格式的文件。",
  invalidSize: "文件超过 8 MB，请压缩后重试。",
  documentsCaption: "已提交审核的全部文件。",
  uploadedOn: "上传于 {date}",
  uploadedAt: "上传时间",
  historyCaption: "银行记录的审核状态变更。",
  supportTitle: "需要协助？",
  supportBody: "专属客服可以为您确认可接受的文件类型与开具要求。",
  supportCta: "联系客服"
};

const DOC_TYPES_JA: Record<KycDocumentType, string> = {
  PASSPORT: "パスポート",
  NATIONAL_ID: "身分証明書",
  DRIVING_LICENCE: "運転免許証",
  PROOF_OF_ADDRESS: "住所証明",
  SELFIE: "自撮り写真",
  SOURCE_OF_FUNDS: "資金源証明",
  OTHER: "その他"
};

const ja: KycCopy = {
  title: "本人確認",
  intro: "本人確認書類と住所証明を 1 点ずつアップロードし、審査を申請してください。",
  unavailable: "本人確認は現在ご利用いただけません。担当者にお問い合わせください。",
  status: {
    NOT_STARTED: "未開始",
    DRAFT: "入力中",
    SUBMITTED: "提出済み",
    UNDER_REVIEW: "審査中",
    ADDITIONAL_INFORMATION_REQUIRED: "追加書類が必要",
    APPROVED: "確認済み",
    REJECTED: "却下",
    EXPIRED: "期限切れ"
  },
  identity: "本人確認書類",
  address: "住所証明",
  required: "必須",
  identityTitle: "お客さま情報",
  identityCaption: "アップロードする書類の記載と一致させてください。",
  fullName: "氏名",
  dateOfBirth: "生年月日",
  nationality: "国籍",
  countryOfResidence: "居住国・地域",
  saveAction: "情報を保存",
  saving: "保存中…",
  saved: "保存しました。",
  locked: "提出済みのため変更できません。",
  uploadTitle: "書類を追加",
  fileLabel: "ファイル",
  typeLabel: "書類の種類",
  uploadAction: "アップロード",
  uploading: "アップロード中…",
  uploaded: "書類をアップロードしました。",
  storageUnavailable: "この環境ではファイル保存が未設定です。担当者にお問い合わせください。",
  sizeHint: "PDF、JPEG、PNG、WebP、最大 8 MB。",
  submitTitle: "審査を申請",
  submitBody: "担当チームが書類を確認し、必要に応じて追加資料を依頼します。",
  submitAction: "審査を申請",
  submitBlocked: "上記の書類 2 点をアップロードしてから審査を申請してください。",
  submitting: "送信中…",
  submitted: "申請しました。担当チームが確認します。",
  documents: "アップロード済み書類",
  noDocuments: "まだ書類がありません。",
  view: "表示",
  history: "審査履歴",
  noHistory: "審査履歴はありません。",
  docType: DOC_TYPES_JA,
  docStatus: { UPLOADED: "審査待ち", APPROVED: "承認済み", REJECTED: "却下" },
  errors: {
    KYC_NO_DOCUMENTS: "先に書類をアップロードしてください。",
    KYC_LOCKED: "提出済みのため変更できません。",
    KYC_IDENTITY_REQUIRED: "生年月日・国籍・居住国を入力してください。",
    KYC_MISSING_IDENTITY: "本人確認書類が必要です。",
    KYC_MISSING_ADDRESS: "住所証明が必要です。",
    KYC_INVALID_STATUS: "現在の段階では実行できません。",
    UNSUPPORTED_TYPE: "PDF、JPEG、PNG、WebP を使用してください。",
    FILE_TOO_LARGE: "ファイルが 8 MB を超えています。",
    UPLOAD_FAILED: "アップロードに失敗しました。",
    STORAGE_NOT_CONFIGURED: "ファイル保存が未設定です。"
  },
  steps: { identity: "お客さま情報", documents: "書類の提出", review: "審査" },
  stepDone: "完了",
  stepCurrent: "入力中",
  stepUpcoming: "未開始",
  progressCaption: "3 ステップで本人確認が完了します。",
  statusNote: {
    NOT_STARTED: "お客さま情報を入力し、書類を 2 点アップロードして審査を申請してください。",
    DRAFT: "お客さま情報を保存しました。必要書類をアップロードして審査を申請してください。",
    SUBMITTED: "申請を受け付けました。審査担当が確認いたします。",
    UNDER_REVIEW: "審査担当が書類を確認しています。追加資料が必要な場合はメッセージでご連絡します。",
    ADDITIONAL_INFORMATION_REQUIRED: "追加資料が必要です。下の審査履歴をご確認のうえ、不足分をアップロードしてください。",
    APPROVED: "本人確認が完了しました。すべてのサービスをご利用いただけます。",
    REJECTED: "書類を確認できませんでした。審査履歴をご確認のうえ、再アップロードしてください。",
    EXPIRED: "書類の有効期限が切れています。有効な書類をアップロードしてください。"
  },
  requirementsTitle: "ご用意いただくもの",
  requirementsCaption: "本人確認書類と住所証明の両方が必要です。",
  requirementIdentity: "本人確認書類 1 点 — パスポート、身分証明書、運転免許証",
  requirementAddress: "直近 3 か月以内に発行された住所証明 1 点",
  requirementFormat: "PDF、JPG、PNG、WebP",
  requirementSize: "1 ファイルあたり 8 MB まで",
  requirementDone: "提出済み",
  requirementMissing: "未提出",
  uploadPanelNote: "通信は暗号化され、審査担当のみが閲覧できます。",
  picker: {
    choose: "ファイルを選択",
    change: "選び直す",
    empty: "ファイルが選択されていません",
    drop: "ここにドロップもできます",
    remove: "ファイルを削除",
    formats: "PDF、JPG、PNG、WebP · 最大 8 MB",
    selected: "アップロード待ち"
  },
  invalidType: "PDF、JPG、PNG、WebP のいずれかを選択してください。",
  invalidSize: "ファイルが 8 MB を超えています。圧縮して再度お試しください。",
  documentsCaption: "審査に提出したすべての書類です。",
  uploadedOn: "{date} にアップロード",
  uploadedAt: "アップロード日",
  historyCaption: "銀行が記録した審査ステータスの履歴です。",
  supportTitle: "ご不明な点は",
  supportBody: "専任サポートが、受付可能な書類と発行要件をご案内します。",
  supportCta: "サポートに連絡"
};

const DOC_TYPES_ES: Record<KycDocumentType, string> = {
  PASSPORT: "Pasaporte",
  NATIONAL_ID: "Documento de identidad",
  DRIVING_LICENCE: "Permiso de conducir",
  PROOF_OF_ADDRESS: "Justificante de domicilio",
  SELFIE: "Selfi",
  SOURCE_OF_FUNDS: "Origen de fondos",
  OTHER: "Otro"
};

const es: KycCopy = {
  title: "Verificación de identidad",
  intro: "Suba un documento de identidad y un justificante de domicilio, y envíelos a revisión.",
  unavailable: "La verificación de identidad no está disponible temporalmente.",
  status: {
    NOT_STARTED: "Sin empezar",
    DRAFT: "En curso",
    SUBMITTED: "Enviado",
    UNDER_REVIEW: "En revisión",
    ADDITIONAL_INFORMATION_REQUIRED: "Se requiere información adicional",
    APPROVED: "Verificado",
    REJECTED: "Rechazado",
    EXPIRED: "Caducado"
  },
  identity: "Documento de identidad",
  address: "Justificante de domicilio",
  required: "Obligatorio",
  identityTitle: "Sus datos",
  identityCaption: "Debe coincidir con el documento que suba.",
  fullName: "Nombre completo",
  dateOfBirth: "Fecha de nacimiento",
  nationality: "Nacionalidad",
  countryOfResidence: "País de residencia",
  saveAction: "Guardar datos",
  saving: "Guardando…",
  saved: "Datos guardados.",
  locked: "Enviado: estos datos ya no se pueden modificar.",
  uploadTitle: "Añadir documento",
  fileLabel: "Archivo",
  typeLabel: "Tipo de documento",
  uploadAction: "Subir",
  uploading: "Subiendo…",
  uploaded: "Documento subido.",
  storageUnavailable: "El almacenamiento de documentos no está configurado. Contacte con su gestor.",
  sizeHint: "PDF, JPEG, PNG o WebP, hasta 8 MB.",
  submitTitle: "Enviar a revisión",
  submitBody: "Su equipo revisará los documentos y podrá solicitar información adicional.",
  submitAction: "Enviar a revisión",
  submitBlocked: "Suba los dos documentos anteriores y envíelos a revisión.",
  submitting: "Enviando…",
  submitted: "Enviado. Su equipo lo revisará.",
  documents: "Sus documentos",
  noDocuments: "Todavía no hay documentos.",
  view: "Ver",
  history: "Historial de revisión",
  noHistory: "Todavía no hay decisiones.",
  docType: DOC_TYPES_ES,
  docStatus: { UPLOADED: "Pendiente", APPROVED: "Aceptado", REJECTED: "Rechazado" },
  errors: {
    KYC_NO_DOCUMENTS: "Suba al menos un documento.",
    KYC_LOCKED: "Enviado: estos datos ya no se pueden modificar.",
    KYC_IDENTITY_REQUIRED: "Rellene la fecha de nacimiento, la nacionalidad y el país de residencia.",
    KYC_MISSING_IDENTITY: "Se requiere un documento de identidad.",
    KYC_MISSING_ADDRESS: "Se requiere un justificante de domicilio.",
    KYC_INVALID_STATUS: "Esta acción no está disponible en esta fase.",
    UNSUPPORTED_TYPE: "Use PDF, JPEG, PNG o WebP.",
    FILE_TOO_LARGE: "El archivo supera los 8 MB.",
    UPLOAD_FAILED: "Error al subir. Inténtelo de nuevo.",
    STORAGE_NOT_CONFIGURED: "El almacenamiento no está configurado."
  },
  steps: { identity: "Sus datos", documents: "Documentos", review: "Revisión" },
  stepDone: "Completado",
  stepCurrent: "En curso",
  stepUpcoming: "Sin empezar",
  progressCaption: "Tres pasos para completar la verificación.",
  statusNote: {
    NOT_STARTED: "Añada sus datos y los dos documentos, y envíelos a revisión.",
    DRAFT: "Sus datos están guardados. Suba los documentos requeridos y envíelos a revisión.",
    SUBMITTED: "Enviado. El equipo de revisión ha sido notificado y lo atenderá en breve.",
    UNDER_REVIEW: "El equipo de revisión está comprobando sus documentos. Le escribiremos si necesitamos algo más.",
    ADDITIONAL_INFORMATION_REQUIRED: "Se necesita más información. Revise el historial y suba el documento que falta.",
    APPROVED: "Identidad verificada. Todos los servicios de la cuenta están disponibles.",
    REJECTED: "Los documentos no fueron aceptados. Revise el historial y suba nuevas copias.",
    EXPIRED: "Un documento ha caducado. Suba una copia vigente para mantener la cuenta operativa."
  },
  requirementsTitle: "Qué necesitamos",
  requirementsCaption: "Se requieren ambos documentos antes de enviar el expediente a revisión.",
  requirementIdentity: "Un documento de identidad: pasaporte, documento nacional o permiso de conducir",
  requirementAddress: "Un justificante de domicilio emitido en los últimos tres meses",
  requirementFormat: "PDF, JPG, PNG o WebP",
  requirementSize: "Hasta 8 MB por archivo",
  requirementDone: "Subido",
  requirementMissing: "Pendiente",
  uploadPanelNote: "Los archivos se cifran en tránsito y solo los ve su equipo de revisión.",
  picker: {
    choose: "Elegir un archivo",
    change: "Cambiar",
    empty: "Ningún archivo seleccionado",
    drop: "o arrástrelo aquí",
    remove: "Quitar archivo",
    formats: "PDF, JPG, PNG o WebP · hasta 8 MB",
    selected: "Listo para subir"
  },
  invalidType: "Utilice un archivo PDF, JPG, PNG o WebP.",
  invalidSize: "El archivo supera los 8 MB. Compŕimalo e inténtelo de nuevo.",
  documentsCaption: "Todos los archivos enviados a revisión.",
  uploadedOn: "Subido el {date}",
  uploadedAt: "Fecha de subida",
  historyCaption: "Cambios de estado registrados por el banco.",
  supportTitle: "¿Necesita ayuda?",
  supportBody: "Su equipo de soporte dedicado puede confirmar qué documento podemos aceptar.",
  supportCta: "Escribir a soporte"
};

const COPIES: Record<string, KycCopy> = { en, zh, ja, es };

export function kycCopyFor(locale: string): KycCopy {
  return COPIES[locale] ?? en;
}
