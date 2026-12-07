"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import { setLocale } from "@/lib/i18n/actions";
import { locales, type Locale } from "@/lib/i18n/messages/en";
import { languageName } from "@/lib/i18n/language-name";

/**
 * Language picker. The choice is written to a cookie and the route refreshed, so
 * the server renders the next response in the chosen language.
 */
export function LocaleSwitcher({
  locale,
  label,
  variant = "default"
}: {
  locale: Locale;
  label: string;
  variant?: "default" | "compact";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const change = (next: Locale) => {
    startTransition(async () => {
      await setLocale(next);
      router.refresh();
    });
  };

  return (
    <label className={`locale-switch ${variant === "compact" ? "compact" : ""}`} data-pending={pending}>
      <Globe size={13} aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
      <select
        value={locale}
        aria-label={label}
        onChange={(event) => change(event.target.value as Locale)}
        disabled={pending}
      >
        {locales.map((item) => (
          <option key={item} value={item}>
            {languageName(item, locale)}
          </option>
        ))}
      </select>
    </label>
  );
}