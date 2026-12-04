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
  }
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
  }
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
  }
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
  }
};

const COPIES: Record<string, KycCopy> = { en, zh, ja, es };

export function kycCopyFor(locale: string): KycCopy {
  return COPIES[locale] ?? en;
}
