"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { isLocale, localeNames, LOCALE_COOKIE, type Locale } from "@/lib/i18n";

/**
 * Persists the chosen language for a year and refreshes the current view so the
 * page comes back already translated.
 */
export async function setLocale(locale: Locale): Promise<void> {
  if (!isLocale(locale)) return;

  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax"
  });

  // The cookie drives the interface; the account field drives notices, event
  // mail and statement PDFs. Keep the two together for signed-in clients so a
  // Chinese session does not keep receiving English communications.
  try {
    const [{ getSessionUser }, { updateUserProfile }] = await Promise.all([
      import("@/lib/auth/user"),
      import("@/lib/auth/store")
    ]);
    const user = await getSessionUser();
    if (user && user.preferredLanguage !== localeNames[locale]) {
      await updateUserProfile(user.id, { preferredLanguage: localeNames[locale] });
    }
  } catch (error) {
    // A locale switch is a UI preference: never fail it because a profile write
    // or a database read did not complete.
    console.error(
      "[locale] preferred language sync failed:",
      error instanceof Error ? error.message : error
    );
  }

  revalidatePath("/", "layout");
}