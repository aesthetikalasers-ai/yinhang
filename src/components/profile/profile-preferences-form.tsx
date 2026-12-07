"use client";

import { useActionState } from "react";
import { Settings } from "lucide-react";
import { updateProfilePreferences, type ProfilePreferenceState } from "@/lib/profile/actions";
import type { ClientCopy } from "@/lib/i18n/client-copy";

/** Locale codes, not display names: an <option value> must not carry the label
 * text, or an English page would ship Chinese characters in its DOM. */
const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "zh", label: "中文（简体）" },
  { code: "ja", label: "日本語" },
  { code: "es", label: "Español" }
] as const;
const CONTACTS = ["Secure message", "Email", "Phone"] as const;

/**
 * The only preferences the client can change without verification: portal
 * language and the channel the relationship team uses. Lives in Settings;
 * the profile page links here instead of hosting a second copy.
 */
export function ProfilePreferencesForm({
  currentLanguage,
  currentContact,
  copy
}: {
  currentLanguage: string;
  currentContact: string;
  copy: ClientCopy["settings"];
}) {
  const [state, formAction, pending] = useActionState<ProfilePreferenceState, FormData>(
    updateProfilePreferences,
    null
  );
  const contactLabel: Record<string, string> = {
    "Secure message": copy.contactSecureMessage,
    Email: copy.contactEmail,
    Phone: copy.contactPhone
  };
  const selectedLanguage = LANGUAGES.some((entry) => entry.label === currentLanguage)
    ? LANGUAGES.find((entry) => entry.label === currentLanguage)!.code
    : LANGUAGES[0].code;
  const selectedContact = CONTACTS.includes(currentContact as (typeof CONTACTS)[number])
    ? currentContact
    : CONTACTS[0];

  return (
    <section className="panel profile-preferences" id="profile-preferences">
      <div className="panel-head">
        <div>
          <h2 className="display-h3">{copy.preferenceTitle}</h2>
          <p className="caption">{copy.preferenceCaption}</p>
        </div>
        <Settings size={16} className="muted-icon" aria-hidden="true" />
      </div>
      <form className="profile-preferences-form" action={formAction}>
        <label className="ledger-field">
          <span>{copy.preferenceLanguage}</span>
          <select name="preferredLanguage" defaultValue={selectedLanguage}>
            {LANGUAGES.map((language) => (
              <option key={language.code} value={language.code}>
                {copy.languageNames[language.code] ?? language.label}
              </option>
            ))}
          </select>
        </label>
        <label className="ledger-field">
          <span>{copy.preferenceContact}</span>
          <select name="preferredContact" defaultValue={selectedContact}>
            {CONTACTS.map((contact) => (
              <option key={contact} value={contact}>{contactLabel[contact]}</option>
            ))}
          </select>
        </label>
        <button className="primary-action" type="submit" disabled={pending}>
          {pending ? copy.savingPreferences : copy.savePreferences}
        </button>
      </form>
      {state?.success && <p className="form-success" role="status">{copy.savedPreferences}</p>}
      {state?.error && <p className="form-error" role="alert">{copy.errorPreferences}</p>}
    </section>
  );
}
