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
  subtitle: string;
  clientSince: string;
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
    advisor: string;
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
    advisorTitle: string;
    advisorBody: string;
    advisorCta: string;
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
  subtitle: "Identity, contact and service details held for {clientNumber}.",
  clientSince: "Client since {date}",
  policyNote:
    "Read-only fields come from the bank record. Fields you have not completed can be added here; changes to information already on file are sent to your relationship team for verification before the record is updated.",
  dataNoteTitle: "How your details are handled",
  dataNoteBody:
    "Identity documents and contact details are held in the encrypted document archive. Statutory identity data is only updated after your relationship team verifies the supporting documents; a request sent from this page does not change the bank record immediately.",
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
    Advisor: "Advisor",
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
    advisor: "Advisor",
    accountsRestricted: "Accounts",
    tradingRestricted: "Trading"
  },
  onboarding: {
    title: "Finish setting up your account",
    body: "These steps unlock transfers and investment services. Your client support team can help with any of them.",
    step: "Step {index}",
    kycTitle: "Verify your identity",
    kycBody: "Send your identification document so your relationship team can complete verification.",
    kycCta: "Go to onboarding support",
    riskTitle: "Complete the risk assessment",
    riskBody: "Suitability is recorded before products can be recommended or purchased.",
    riskCta: "Arrange the assessment",
    detailsTitle: "Complete your details",
    detailsBody: "Missing information delays statements and service requests.",
    detailsCta: "Review missing details",
    advisorTitle: "Your advisor will be assigned",
    advisorBody: "A dedicated advisor is assigned as onboarding completes. Until then, client support handles your requests and replies in secure messages.",
    advisorCta: "Message client support"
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
      "This request is sent as a secure message. Your relationship team verifies supporting documents before the bank record changes.",
    completeIntro:
      "This detail is not on file yet. Send it as a secure message and your relationship team will add it to the record once verified.",
    field: "Field",
    current: "Current value",
    newValue: "Requested value",
    reason: "Reason / supporting document",
    submit: "Submit request",
    completeSubmit: "Send details",
    cancel: "Cancel",
    success: "Request submitted. Your relationship team can see it in secure messages.",
    error: "The request could not be sent. Please try again.",
    newValuePlaceholder: "Enter the value",
    reasonPlaceholder: "Add a note and mention any supporting document",
    consent: "I understand this is a request, not an immediate change."
  }
};

const zh: ProfileCopy = {
  eyebrow: "客户门户 · 资料",
  title: "个人资料",
  subtitle: "以下为 {clientNumber} 的身份、联系方式与服务信息。",
  clientSince: "建立关系时间：{date}",
  policyNote:
    "只读字段来自银行记录。尚未填写的字段可在此补充；已登记信息的变更将以安全消息提交，经客户顾问团队核验后才会更新银行记录。",
  dataNoteTitle: "资料保管方式",
  dataNoteBody:
    "身份证件与联系方式保存在加密文档档案中。法定身份信息仅会在客户顾问团队核验证明材料后更新；本页提交的申请不会立即修改银行记录。",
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
    Advisor: "客户顾问",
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
    advisor: "顾问",
    accountsRestricted: "账户",
    tradingRestricted: "交易"
  },
  onboarding: {
    title: "完成开户设置",
    body: "以下步骤完成后即可使用转账与投资服务。如需协助，可随时联系客户支持团队。",
    step: "第 {index} 步",
    kycTitle: "完成身份核验",
    kycBody: "请提交身份证件，客户顾问团队将据此完成核验。",
    kycCta: "前往开户支持",
    riskTitle: "完成风险测评",
    riskBody: "在记录风险承受能力之前，产品推荐与申购暂不可用。",
    riskCta: "预约风险测评",
    detailsTitle: "补全个人信息",
    detailsBody: "信息缺失会影响对账单送达与业务办理。",
    detailsCta: "查看待补字段",
    advisorTitle: "客户顾问将在开户后分配",
    advisorBody: "专属顾问会在开户流程完成后指派。在此之前，由客户支持团队受理您的请求并通过安全消息回复。",
    advisorCta: "联系客户支持"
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
    intro: "申请将以安全消息提交；客户顾问团队核验证明材料后，才会更新银行记录。",
    completeIntro: "该项信息尚未登记。请以安全消息提交，客户顾问团队核验后会补入记录。",
    field: "字段",
    current: "当前值",
    newValue: "拟填写内容",
    reason: "说明 / 证明材料",
    submit: "提交申请",
    completeSubmit: "提交信息",
    cancel: "取消",
    success: "已提交，客户顾问团队可在安全消息中查看。",
    error: "提交失败，请稍后重试。",
    newValuePlaceholder: "请输入内容",
    reasonPlaceholder: "请说明情况，并注明可提供的证明文件",
    consent: "我理解这是变更申请，不会立即修改银行记录。"
  }
};

const profileCopy: Partial<Record<Locale, ProfileCopy>> = { en, zh };

export function profileFor(locale: Locale): ProfileCopy {
  return profileCopy[locale] ?? en;
}

export function translateProfileValue(value: string, copy: ProfileCopy): string {
  return copy.values[value] ?? value;
}
