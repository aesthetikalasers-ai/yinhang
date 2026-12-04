/**
 * Copy for the password lifecycle.
 *
 * Kept separate from the shared message table because these strings are only
 * used by three forms; the four locales still have to stay in sync, which the
 * `PasswordCopy` type enforces.
 */

export type PasswordCopy = {
  common: { back: string; rules: string };
  forgot: {
    title: string;
    intro: string;
    emailLabel: string;
    submit: string;
    pending: string;
    sent: string;
    devHint: string;
    /** Shown when mail cannot be sent: the request goes to the desk instead. */
    handoff: string;
    /** Card heading, distinct from the page title beside it. */
    cardTitle: string;
    /** What the emailed link does. The password rules do not belong here. */
    formHint: string;
    /** Always-visible "contact the desk" block. */
    contactTitle: string;
    contactBody: string;
    contactAction: string;
  };
  reset: {
    title: string;
    intro: string;
    passwordLabel: string;
    confirmLabel: string;
    submit: string;
    pending: string;
    success: string;
    missingToken: string;
  };
  change: {
    title: string;
    intro: string;
    currentLabel: string;
    passwordLabel: string;
    confirmLabel: string;
    submit: string;
    pending: string;
    success: string;
  };
  errors: {
    invalidEmail: string;
    mismatch: string;
    invalidToken: string;
    wrongCurrent: string;
    generic: string;
    TOO_SHORT: string;
    TOO_LONG: string;
    SAME_AS_CURRENT: string;
    CONTAINS_IDENTITY: string;
  };
};

const en: PasswordCopy = {
  common: {
    back: "Back to sign in",
    rules: "At least 10 characters. Do not reuse your email address or name."
  },
  forgot: {
    title: "Reset your password",
    intro: "Enter the email address on your account. If it exists, we will send a reset link.",
    emailLabel: "Email address",
    submit: "Send reset link",
    pending: "Sending…",
    sent: "If that address is registered, a reset link is on its way. The link expires in 45 minutes.",
    devHint: "Development mode (no mail provider configured). Use this link:",
    cardTitle: "Send a reset link",
    formHint: "The link works once and expires in 45 minutes.",
    handoff: "We could not send the email just now. Please contact your dedicated support team: once they have verified your identity they can issue a one-time reset link from your record.",
    contactTitle: "Prefer to speak to someone?",
    contactBody: "Your dedicated support team can verify your identity and issue a reset link. Have your client number ready.",
    contactAction: "Email the desk"
  },
  reset: {
    title: "Choose a new password",
    intro: "This link can be used once and expires 45 minutes after it was requested.",
    passwordLabel: "New password",
    confirmLabel: "Confirm new password",
    submit: "Set new password",
    pending: "Saving…",
    success: "Your password has been changed. Every device has been signed out.",
    missingToken: "This reset link is invalid. Request a new one."
  },
  change: {
    title: "Change password",
    intro: "You will stay signed in on this device; every other session is signed out.",
    currentLabel: "Current password",
    passwordLabel: "New password",
    confirmLabel: "Confirm new password",
    submit: "Update password",
    pending: "Updating…",
    success: "Password updated. Other devices have been signed out."
  },
  errors: {
    invalidEmail: "Enter a valid email address.",
    mismatch: "The two passwords do not match.",
    invalidToken: "This reset link is invalid or has expired.",
    wrongCurrent: "The current password is incorrect.",
    generic: "Something went wrong. Please try again.",
    TOO_SHORT: "Use at least 10 characters.",
    TOO_LONG: "Use no more than 128 characters.",
    SAME_AS_CURRENT: "Choose a password different from the current one.",
    CONTAINS_IDENTITY: "Do not include your email address or name in the password."
  }
};

const zh: PasswordCopy = {
  common: {
    back: "返回登录",
    rules: "至少 10 个字符，不要使用邮箱地址或姓名。"
  },
  forgot: {
    title: "重置密码",
    intro: "请输入账户邮箱。如果该邮箱已注册，我们会发送重置链接。",
    emailLabel: "电子邮箱",
    submit: "发送重置链接",
    pending: "发送中…",
    sent: "如果该邮箱已注册，重置链接已发出，45 分钟内有效。",
    devHint: "开发模式（未配置邮件服务），请使用此链接：",
    cardTitle: "发送重置链接",
    formHint: "链接 45 分钟内有效，且只能使用一次。",
    handoff: "邮件暂时无法发送。请联系您的专属客服团队：核验身份后，客服可在客户档案中为您签发一次性重置链接。",
    contactTitle: "更愿意联系人工？",
    contactBody: "专属客服团队可在核验身份后签发重置链接，来电时请准备您的客户编号。",
    contactAction: "发送邮件给客服团队"
  },
  reset: {
    title: "设置新密码",
    intro: "该链接只能使用一次，并在申请后 45 分钟失效。",
    passwordLabel: "新密码",
    confirmLabel: "确认新密码",
    submit: "保存新密码",
    pending: "保存中…",
    success: "密码已修改，所有设备均已退出登录。",
    missingToken: "重置链接无效，请重新申请。"
  },
  change: {
    title: "修改密码",
    intro: "当前设备保持登录，其他所有会话将被退出。",
    currentLabel: "当前密码",
    passwordLabel: "新密码",
    confirmLabel: "确认新密码",
    submit: "更新密码",
    pending: "更新中…",
    success: "密码已更新，其他设备已退出登录。"
  },
  errors: {
    invalidEmail: "请输入有效的邮箱地址。",
    mismatch: "两次输入的密码不一致。",
    invalidToken: "重置链接无效或已过期。",
    wrongCurrent: "当前密码不正确。",
    generic: "操作失败，请稍后重试。",
    TOO_SHORT: "密码至少需要 10 个字符。",
    TOO_LONG: "密码不能超过 128 个字符。",
    SAME_AS_CURRENT: "新密码不能与当前密码相同。",
    CONTAINS_IDENTITY: "密码中不能包含邮箱地址或姓名。"
  }
};

const ja: PasswordCopy = {
  common: {
    back: "サインインに戻る",
    rules: "10 文字以上。メールアドレスや氏名は使用しないでください。"
  },
  forgot: {
    title: "パスワードを再設定",
    intro: "ご登録のメールアドレスを入力してください。登録がある場合、再設定リンクをお送りします。",
    emailLabel: "メールアドレス",
    submit: "再設定リンクを送信",
    pending: "送信中…",
    sent: "登録がある場合、再設定リンクを送信しました。有効期限は 45 分です。",
    devHint: "開発モード（メール未設定）。次のリンクを使用してください：",
    cardTitle: "再設定リンクを送信",
    formHint: "リンクの有効期限は45分で、一度のみ使用できます。",
    handoff: "メールを送信できませんでした。担当アドバイザーにご連絡ください。本人確認後、顧客記録から一度限りの再設定リンクを発行できます。",
    contactTitle: "担当者へのご連絡",
    contactBody: "本人確認のうえ再設定リンクを発行します。お客様番号をご用意ください。",
    contactAction: "アドバイザーへメール"
  },
  reset: {
    title: "新しいパスワードを設定",
    intro: "このリンクは 1 回のみ有効で、申請から 45 分で失効します。",
    passwordLabel: "新しいパスワード",
    confirmLabel: "新しいパスワード（確認）",
    submit: "パスワードを設定",
    pending: "保存中…",
    success: "パスワードを変更しました。すべての端末からサインアウトされました。",
    missingToken: "このリンクは無効です。もう一度申請してください。"
  },
  change: {
    title: "パスワード変更",
    intro: "この端末はサインインしたまま、他のすべてのセッションはサインアウトされます。",
    currentLabel: "現在のパスワード",
    passwordLabel: "新しいパスワード",
    confirmLabel: "新しいパスワード（確認）",
    submit: "パスワードを更新",
    pending: "更新中…",
    success: "パスワードを更新しました。他の端末はサインアウトされました。"
  },
  errors: {
    invalidEmail: "有効なメールアドレスを入力してください。",
    mismatch: "パスワードが一致しません。",
    invalidToken: "リンクが無効または期限切れです。",
    wrongCurrent: "現在のパスワードが正しくありません。",
    generic: "処理に失敗しました。もう一度お試しください。",
    TOO_SHORT: "10 文字以上で入力してください。",
    TOO_LONG: "128 文字以内で入力してください。",
    SAME_AS_CURRENT: "現在と異なるパスワードを設定してください。",
    CONTAINS_IDENTITY: "メールアドレスや氏名を含めないでください。"
  }
};

const es: PasswordCopy = {
  common: {
    back: "Volver al inicio de sesión",
    rules: "Al menos 10 caracteres. No use su correo ni su nombre."
  },
  forgot: {
    title: "Restablecer contraseña",
    intro: "Introduzca el correo de su cuenta. Si existe, enviaremos un enlace de restablecimiento.",
    emailLabel: "Correo electrónico",
    submit: "Enviar enlace",
    pending: "Enviando…",
    sent: "Si el correo está registrado, el enlace ya se ha enviado. Caduca en 45 minutos.",
    devHint: "Modo desarrollo (sin proveedor de correo). Use este enlace:",
    cardTitle: "Enviar enlace",
    formHint: "El enlace caduca en 45 minutos y solo puede usarse una vez.",
    handoff: "No pudimos enviar el correo. Contacte con su equipo asesor: tras verificar su identidad pueden emitir un enlace de un solo uso desde su expediente.",
    contactTitle: "¿Prefiere hablar con alguien?",
    contactBody: "Su equipo asesor puede verificar su identidad y emitir un enlace de restablecimiento. Tenga a mano su número de cliente.",
    contactAction: "Escribir al equipo"
  },
  reset: {
    title: "Elija una nueva contraseña",
    intro: "Este enlace solo se puede usar una vez y caduca 45 minutos después de solicitarlo.",
    passwordLabel: "Nueva contraseña",
    confirmLabel: "Confirmar contraseña",
    submit: "Guardar contraseña",
    pending: "Guardando…",
    success: "Contraseña cambiada. Se ha cerrado la sesión en todos los dispositivos.",
    missingToken: "El enlace no es válido. Solicite uno nuevo."
  },
  change: {
    title: "Cambiar contraseña",
    intro: "Esta sesión se mantiene; el resto de dispositivos se cerrará.",
    currentLabel: "Contraseña actual",
    passwordLabel: "Nueva contraseña",
    confirmLabel: "Confirmar contraseña",
    submit: "Actualizar contraseña",
    pending: "Actualizando…",
    success: "Contraseña actualizada. Los demás dispositivos se han cerrado."
  },
  errors: {
    invalidEmail: "Introduzca un correo válido.",
    mismatch: "Las contraseñas no coinciden.",
    invalidToken: "El enlace no es válido o ha caducado.",
    wrongCurrent: "La contraseña actual no es correcta.",
    generic: "Algo ha fallado. Inténtelo de nuevo.",
    TOO_SHORT: "Use al menos 10 caracteres.",
    TOO_LONG: "Use como máximo 128 caracteres.",
    SAME_AS_CURRENT: "Elija una contraseña distinta de la actual.",
    CONTAINS_IDENTITY: "No incluya su correo ni su nombre."
  }
};

const COPIES: Record<string, PasswordCopy> = { en, zh, ja, es };

export function passwordCopyFor(locale: string): PasswordCopy {
  return COPIES[locale] ?? en;
}
