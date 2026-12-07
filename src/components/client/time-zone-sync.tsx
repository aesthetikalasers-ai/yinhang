"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const COOKIE = "pb_tz";

/**
 * Records the browser's time zone in a cookie so the server can render times in
 * the reader's own zone.
 *
 * The server cannot see the time zone on its own, and guessing one (the bank's
 * headquarters, say) is worse than asking. The cookie is read by the settings
 * page; nothing security-relevant lives in it.
 */
export function TimeZoneSync() {
  const router = useRouter();

  useEffect(() => {
    let zone = "";
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
    } catch {
      zone = "";
    }
    if (!zone) return;

    const current = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${COOKIE}=`))
      ?.slice(COOKIE.length + 1);

    if (current === encodeURIComponent(zone)) return;

    document.cookie = `${COOKIE}=${encodeURIComponent(zone)}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }, [router]);

  return null;
}
