"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/user";
import { updateUserProfile } from "@/lib/auth/store";
import { updateClientControls } from "@/lib/client-controls/store";
import { recordAudit } from "@/lib/audit/store";
import { setLocale } from "@/lib/i18n/actions";
import type { Locale } from "@/lib/i18n/messages/en";

export type ProfilePreferenceState = { error?: "invalid"; success?: true } | null;

/** The form now posts a locale code; the stored field keeps its label form. */
const LANGUAGE_TO_LOCALE: Record<string, Locale> = {
  en: "en",
  zh: "zh",
  ja: "ja",
  es: "es",
  // Accepted for a form submitted from a page cached before this change.
  English: "en",
  "English (UK)": "en",
  "中文（简体）": "zh",
  "日本語": "ja",
  "Español": "es"
};

const LOCALE_TO_LANGUAGE: Record<Locale, string> = {
  en: "English",
  zh: "中文（简体）",
  ja: "日本語",
  es: "Español"
};

const CONTACT_CHANNELS = ["Secure message", "Email", "Phone"] as const;
type ContactChannel = (typeof CONTACT_CHANNELS)[number];

/**
 * Self-service preferences only. Statutory identity, KYC facts and risk data
 * never pass through this action: they require a change request and operator
 * verification.
 */
export async function updateProfilePreferences(
  _previous: ProfilePreferenceState,
  formData: FormData
): Promise<ProfilePreferenceState> {
  const user = await getSessionUser();
  if (!user) return { error: "invalid" };

  const language = String(formData.get("preferredLanguage") ?? "").trim();
  const contact = String(formData.get("preferredContact") ?? "").trim();
  const locale = LANGUAGE_TO_LOCALE[language];

  if (!locale || !CONTACT_CHANNELS.includes(contact as ContactChannel)) {
    return { error: "invalid" };
  }

  await updateUserProfile(user.id, { preferredLanguage: LOCALE_TO_LANGUAGE[locale] });
  await updateClientControls(
    user.id,
    { preferredContact: contact as ContactChannel },
    `${user.email} (client)`
  );
  await setLocale(locale);

  await recordAudit({
    actorId: user.id,
    actorEmail: user.email,
    actorName: user.displayName,
    action: "client.preferences.update",
    targetType: "client",
    targetId: user.id,
    targetLabel: user.clientNumber,
    detail: `Language ${language} · contact ${contact}`
  });

  revalidatePath("/client/profile");
  revalidatePath("/client/settings");
  return { success: true };
}
