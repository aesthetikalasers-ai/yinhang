/**
 * Copy for the email verification page and its emails.
 * Same four locales as the rest of the portal.
 */
export type VerifyCopy = {
  title: string;
  body: string;
  emailLabel: string;
  submit: string;
  pending: string;
  sent: string;
  verified: string;
  invalid: string;
  invalidEmail: string;
  back: string;
  devHint: string;
  resendTitle: string;
  resendSubmit: string;
};

const en: VerifyCopy = {
  title: "Verify your email",
  body: "Open the link we emailed you to activate your account.",
  emailLabel: "Email address",
  submit: "Verify email",
  pending: "Verifying…",
  sent: "If that address needs verification, a new link is on its way.",
  verified: "Email verified. You can sign in now.",
  invalid: "This verification link is invalid or has expired.",
  invalidEmail: "Enter a valid email address.",
  back: "Back to sign in",
  devHint: "Development mode (no mail provider configured). Use this link:",
  resendTitle: "Need a new link?",
  resendSubmit: "Resend verification email"
};

const zh: VerifyCopy = {
  title: "验证邮箱",
  body: "请打开我们发送的邮件中的链接以激活账户。",
  emailLabel: "电子邮箱",
  submit: "验证邮箱",
  pending: "验证中…",
  sent: "如果该邮箱需要验证，新链接已发出。",
  verified: "邮箱已验证，现在可以登录。",
  invalid: "验证链接无效或已过期。",
  invalidEmail: "请输入有效的邮箱地址。",
  back: "返回登录",
  devHint: "开发模式（未配置邮件服务），请使用此链接：",
  resendTitle: "需要新的链接？",
  resendSubmit: "重新发送验证邮件"
};

const ja: VerifyCopy = {
  title: "メールアドレスの確認",
  body: "届いたメールのリンクを開いてアカウントを有効化してください。",
  emailLabel: "メールアドレス",
  submit: "メールを確認",
  pending: "確認中…",
  sent: "確認が必要な場合、新しいリンクを送信しました。",
  verified: "メールを確認しました。サインインできます。",
  invalid: "確認リンクが無効または期限切れです。",
  invalidEmail: "有効なメールアドレスを入力してください。",
  back: "サインインに戻る",
  devHint: "開発モード（メール未設定）。次のリンクを使用してください：",
  resendTitle: "新しいリンクが必要ですか？",
  resendSubmit: "確認メールを再送"
};

const es: VerifyCopy = {
  title: "Verifique su correo",
  body: "Abra el enlace del correo para activar su cuenta.",
  emailLabel: "Correo electrónico",
  submit: "Verificar correo",
  pending: "Verificando…",
  sent: "Si el correo necesita verificación, el nuevo enlace ya se ha enviado.",
  verified: "Correo verificado. Ya puede iniciar sesión.",
  invalid: "El enlace no es válido o ha caducado.",
  invalidEmail: "Introduzca un correo válido.",
  back: "Volver al inicio de sesión",
  devHint: "Modo desarrollo (sin proveedor de correo). Use este enlace:",
  resendTitle: "¿Necesita un enlace nuevo?",
  resendSubmit: "Reenviar correo de verificación"
};

const COPIES: Record<string, VerifyCopy> = { en, zh, ja, es };

export function verifyCopyFor(locale: string): VerifyCopy {
  return COPIES[locale] ?? en;
}