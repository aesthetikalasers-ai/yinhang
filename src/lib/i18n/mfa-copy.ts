/** Copy for the TOTP enrolment and sign-in challenge, in all four locales. */

export type MfaCopy = {
  title: string;
  intro: string;
  enabled: string;
  disabled: string;
  enable: string;
  manage: string;
  unavailable: string;
  setupTitle: string;
  setupIntro: string;
  scan: string;
  manualKey: string;
  codeLabel: string;
  confirm: string;
  confirming: string;
  recoveryTitle: string;
  recoveryNote: string;
  recoveryRemaining: string;
  disableTitle: string;
  disableIntro: string;
  passwordLabel: string;
  disable: string;
  disabling: string;
  loginTitle: string;
  loginIntro: string;
  loginSubmit: string;
  loginPending: string;
  useRecovery: string;
  back: string;
  errors: {
    invalidCode: string;
    expired: string;
    wrongPassword: string;
    alreadyEnabled: string;
    notFound: string;
    noDatabase: string;
    rateLimited: string;
    generic: string;
  };
};

const en: MfaCopy = {
  title: "Two-factor authentication",
  intro: "Add a second step at sign-in with an authenticator app.",
  enabled: "Two-factor authentication is on.",
  disabled: "Two-factor authentication is off.",
  enable: "Set up authenticator",
  manage: "Manage two-factor",
  unavailable: "Two-factor authentication requires the database backend.",
  setupTitle: "Set up your authenticator",
  setupIntro: "Scan the code, then enter the six-digit code shown in the app.",
  scan: "Scan with Google Authenticator, 1Password, Microsoft Authenticator or a compatible app.",
  manualKey: "Or enter this key manually:",
  codeLabel: "Six-digit code",
  confirm: "Activate",
  confirming: "Activating…",
  recoveryTitle: "Recovery codes",
  recoveryNote: "Store these now. Each code works once and is the only way in if you lose the device.",
  recoveryRemaining: "Unused recovery codes remaining:",
  disableTitle: "Turn off two-factor authentication",
  disableIntro: "Confirm with your password and a current code from the app.",
  passwordLabel: "Password",
  disable: "Turn off",
  disabling: "Turning off…",
  loginTitle: "Two-factor check",
  loginIntro: "Enter the six-digit code from your authenticator app, or a recovery code.",
  loginSubmit: "Verify",
  loginPending: "Verifying…",
  useRecovery: "You can also enter one of your recovery codes above.",
  back: "Back to sign in",
  errors: {
    invalidCode: "That code is not valid. Try the next one.",
    expired: "This check has expired. Sign in again.",
    wrongPassword: "The password is incorrect.",
    alreadyEnabled: "Two-factor authentication is already active.",
    notFound: "This setup is no longer available.",
    noDatabase: "Two-factor authentication needs the database backend.",
    rateLimited: "Too many attempts. Wait a few minutes and try again.",
    generic: "Something went wrong. Please try again."
  }
};

const zh: MfaCopy = {
  title: "两步验证",
  intro: "使用身份验证器在登录时增加第二道校验。",
  enabled: "两步验证已启用。",
  disabled: "两步验证未启用。",
  enable: "设置身份验证器",
  manage: "管理两步验证",
  unavailable: "两步验证需要数据库后端。",
  setupTitle: "设置身份验证器",
  setupIntro: "扫描二维码，然后输入应用中显示的六位验证码。",
  scan: "使用 Google Authenticator、1Password、Microsoft Authenticator 或兼容应用扫描。",
  manualKey: "或手动输入此密钥：",
  codeLabel: "六位验证码",
  confirm: "启用",
  confirming: "启用中…",
  recoveryTitle: "恢复码",
  recoveryNote: "请立即保存。每个恢复码只能使用一次，是丢失设备后唯一的登录方式。",
  recoveryRemaining: "剩余可用恢复码：",
  disableTitle: "关闭两步验证",
  disableIntro: "请输入密码和当前验证器中的验证码以确认。",
  passwordLabel: "密码",
  disable: "关闭",
  disabling: "关闭中…",
  loginTitle: "两步验证",
  loginIntro: "请输入身份验证器中的六位验证码，或使用恢复码。",
  loginSubmit: "验证",
  loginPending: "验证中…",
  useRecovery: "也可以直接输入一个恢复码。",
  back: "返回登录",
  errors: {
    invalidCode: "验证码不正确，请使用最新的验证码。",
    expired: "验证已过期，请重新登录。",
    wrongPassword: "密码不正确。",
    alreadyEnabled: "两步验证已启用。",
    notFound: "该设置已失效。",
    noDatabase: "两步验证需要数据库后端。",
    rateLimited: "尝试次数过多，请稍后再试。",
    generic: "操作失败，请重试。"
  }
};

const ja: MfaCopy = {
  title: "二要素認証",
  intro: "認証アプリを使ってサインインに 2 つ目の確認を追加します。",
  enabled: "二要素認証は有効です。",
  disabled: "二要素認証は無効です。",
  enable: "認証アプリを設定",
  manage: "二要素認証を管理",
  unavailable: "二要素認証にはデータベースが必要です。",
  setupTitle: "認証アプリを設定",
  setupIntro: "コードを読み取り、アプリに表示される 6 桁のコードを入力してください。",
  scan: "Google Authenticator、1Password、Microsoft Authenticator などで読み取ります。",
  manualKey: "または次のキーを手動で入力：",
  codeLabel: "6 桁のコード",
  confirm: "有効化",
  confirming: "有効化中…",
  recoveryTitle: "リカバリーコード",
  recoveryNote: "必ず保存してください。各コードは 1 回限り有効で、端末を失った際の唯一の手段です。",
  recoveryRemaining: "未使用のリカバリーコード：",
  disableTitle: "二要素認証を無効化",
  disableIntro: "パスワードと現在のコードで確認してください。",
  passwordLabel: "パスワード",
  disable: "無効化",
  disabling: "無効化中…",
  loginTitle: "二要素認証",
  loginIntro: "認証アプリの 6 桁コード、またはリカバリーコードを入力してください。",
  loginSubmit: "確認",
  loginPending: "確認中…",
  useRecovery: "リカバリーコードも上記に入力できます。",
  back: "サインインに戻る",
  errors: {
    invalidCode: "コードが正しくありません。最新のコードをお試しください。",
    expired: "確認の有効期限が切れました。再度サインインしてください。",
    wrongPassword: "パスワードが正しくありません。",
    alreadyEnabled: "二要素認証は既に有効です。",
    notFound: "この設定は利用できません。",
    noDatabase: "二要素認証にはデータベースが必要です。",
    rateLimited: "試行回数が多すぎます。しばらくしてからお試しください。",
    generic: "処理に失敗しました。もう一度お試しください。"
  }
};

const es: MfaCopy = {
  title: "Verificación en dos pasos",
  intro: "Añada un segundo paso al iniciar sesión con una aplicación de autenticación.",
  enabled: "La verificación en dos pasos está activada.",
  disabled: "La verificación en dos pasos está desactivada.",
  enable: "Configurar autenticador",
  manage: "Gestionar verificación",
  unavailable: "La verificación en dos pasos requiere la base de datos.",
  setupTitle: "Configure su autenticador",
  setupIntro: "Escanee el código e introduzca el código de seis dígitos que muestra la aplicación.",
  scan: "Use Google Authenticator, 1Password, Microsoft Authenticator o una app compatible.",
  manualKey: "O introduzca esta clave manualmente:",
  codeLabel: "Código de seis dígitos",
  confirm: "Activar",
  confirming: "Activando…",
  recoveryTitle: "Códigos de recuperación",
  recoveryNote: "Guárdelos ahora. Cada código funciona una vez y es la única entrada si pierde el dispositivo.",
  recoveryRemaining: "Códigos de recuperación sin usar:",
  disableTitle: "Desactivar la verificación en dos pasos",
  disableIntro: "Confirme con su contraseña y un código actual de la aplicación.",
  passwordLabel: "Contraseña",
  disable: "Desactivar",
  disabling: "Desactivando…",
  loginTitle: "Verificación en dos pasos",
  loginIntro: "Introduzca el código de seis dígitos de su aplicación o un código de recuperación.",
  loginSubmit: "Verificar",
  loginPending: "Verificando…",
  useRecovery: "También puede introducir un código de recuperación arriba.",
  back: "Volver al inicio de sesión",
  errors: {
    invalidCode: "El código no es válido. Pruebe el siguiente.",
    expired: "La verificación ha caducado. Inicie sesión de nuevo.",
    wrongPassword: "La contraseña no es correcta.",
    alreadyEnabled: "La verificación en dos pasos ya está activa.",
    notFound: "Esta configuración ya no está disponible.",
    noDatabase: "La verificación en dos pasos requiere la base de datos.",
    rateLimited: "Demasiados intentos. Espere unos minutos.",
    generic: "Algo ha fallado. Inténtelo de nuevo."
  }
};

const COPIES: Record<string, MfaCopy> = { en, zh, ja, es };

export function mfaCopyFor(locale: string): MfaCopy {
  return COPIES[locale] ?? en;
}
