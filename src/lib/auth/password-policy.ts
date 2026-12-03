/**
 * Password policy.
 *
 * Pure on purpose: the same rules are applied when a password is set, when it
 * is reset, and in unit tests. Returning a code (not a sentence) keeps the
 * caller responsible for localization.
 */

export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;

export type PasswordRuleError =
  | "TOO_SHORT"
  | "TOO_LONG"
  | "SAME_AS_CURRENT"
  | "CONTAINS_IDENTITY";

export function validatePassword(
  password: string,
  context: { email: string; displayName?: string; currentPassword?: string }
): PasswordRuleError | null {
  if (password.length < MIN_PASSWORD_LENGTH) return "TOO_SHORT";
  if (password.length > MAX_PASSWORD_LENGTH) return "TOO_LONG";

  if (context.currentPassword !== undefined && password === context.currentPassword) {
    return "SAME_AS_CURRENT";
  }

  const localPart = context.email.split("@")[0]?.trim().toLowerCase();
  const lowered = password.toLowerCase();
  if (localPart && localPart.length >= 3 && lowered.includes(localPart)) return "CONTAINS_IDENTITY";
  if (context.displayName && context.displayName.trim().length >= 3) {
    if (lowered.includes(context.displayName.trim().toLowerCase())) return "CONTAINS_IDENTITY";
  }

  return null;
}