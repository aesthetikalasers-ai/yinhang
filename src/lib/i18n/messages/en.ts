/**
 * Message catalogue, English first.
 *
 * English is the source of truth for the key set: every other locale is typed
 * against `typeof en`, so a missing or misspelled key is a compile error rather
 * than a blank space in the interface.
 */

export const locales = ["en", "ja", "zh", "es"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

/** Endonyms — a language is always listed in its own script. */
export const localeNames: Record<Locale, string> = {
  en: "English",
  ja: "日本語",
  zh: "中文",
  es: "Español"
};

export const en = {
  "brand.privateWealth": "Private wealth",
  "brand.privateBanking": "Private banking",
  "brand.operatorConsole": "Operator console",

  "landing.eyebrow": "Private banking and wealth management",
  "landing.title": "Mizuho Bank. Every holding, weighed carefully.",
  "landing.body":
    "Consolidated portfolio oversight, disciplined reporting and direct access to your relationship team — delivered through a single, secure platform.",
  "landing.assurance.mfa": "Multi-factor authentication on every sign-in",
  "landing.assurance.archive": "Encrypted document archive and audit trail",
  "landing.cap1.title": "Consolidated oversight",
  "landing.cap1.copy": "Portfolio value, allocation and performance across every mandate and currency.",
  "landing.cap2.title": "Reporting and statements",
  "landing.cap2.copy": "Quarterly consolidated statements, valuation reports and tax summaries.",
  "landing.cap3.title": "Compliance workflow",
  "landing.cap3.copy": "KYC review, risk profiling and source-of-funds documentation.",
  "landing.cap4.title": "Relationship servicing",
  "landing.cap4.copy": "Secure messaging with your relationship manager and document exchange.",
  "landing.footer.left": "Mizuho Bank · Global custody and advisory operations",
  "landing.footer.right": "Values shown in the client portal are stated as at the valuation date displayed.",

  "auth.signIn.title": "Client sign in",
  "auth.signIn.sub": "Sign in with the email address and password registered to your account.",
  "auth.signIn.help": "Need help? Contact your relationship manager or the private bank service desk.",
  "auth.email": "Email address",
  "auth.emailPlaceholder": "name@example.com",
  "auth.password": "Password",
  "auth.passwordPlaceholder": "Enter your password",
  "auth.remember": "Remember this device",
  "auth.signIn": "Sign in",
  "auth.signingIn": "Signing in…",
  "auth.forgot": "Forgot password",
  "auth.openAccount": "Open an account",
  "auth.fullName": "Full name",
  "auth.fullNamePlaceholder": "As it should appear on your statements",
  "auth.passwordHint": "At least 10 characters",
  "auth.confirmPassword": "Confirm password",
  "auth.confirmPlaceholder": "Re-enter your password",
  "auth.createAccount": "Create account",
  "auth.creating": "Creating account…",
  "auth.clientNumberNote": "Your client number is issued on registration",
  "auth.backToSignIn": "Back to sign in",

  "register.eyebrow": "Client onboarding",
  "register.title": "Open a private banking relationship.",
  "register.body":
    "Register your details to receive a client number. Your relationship team completes identity verification before the first instruction.",

  "register.assurance.hash": "Passwords are salted and hashed — never stored in plain text",
  "register.assurance.session": "Each sign-in issues a signed, HttpOnly session",
  "register.signUp.title": "Create your account",
  "register.signUp.sub":
    "Your name and email address are used exactly as entered on every statement and report.",
  "register.already": "Already registered?",
  "register.signInLink": "Sign in",
  "staff.title": "Staff sign in",
  "staff.sub":
    "Restricted area. Client accounts can be frozen here; the reason provided is shown to the client on their next request.",
  "staff.help": "Authorised staff only. All actions are attributable to your account.",

  "nav.workspace": "Client workspace",
  "nav.primary": "Primary client navigation",
  "nav.client": "Client navigation",
  "nav.overview": "Overview",
  "nav.profile": "Profile",
  "nav.accounts": "Accounts",
  "nav.portfolio": "Portfolio",
  "nav.holdings": "Holdings",
  "nav.transactions": "Transactions",
  "nav.documents": "Documents",
  "nav.statements": "Statements",
  "nav.notifications": "Notifications",
  "nav.messages": "Messages",
  "nav.settings": "Settings",
  "nav.more": "More",
  "nav.home": "Home",
  "nav.yourAccount": "Your account",

  "header.clientPortal": "Client portal",
  "header.clientNumber": "Client number",
  "header.baseCurrency": "Base currency",

  "action.signOut": "Sign out",
  "action.language": "Language",
  "action.closeMenu": "Close menu",
  "action.skipToContent": "Skip to main content"
} as const;

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;