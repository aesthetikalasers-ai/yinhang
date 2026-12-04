import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSessionUser } from "@/lib/auth/user";
import { getClientSnapshot } from "@/lib/client-snapshot";
import { getI18n, interpolate } from "@/lib/i18n";
import { bankingFor } from "@/lib/i18n/banking-copy";
import { clientFor } from "@/lib/i18n/client-copy";
import { getClientControls } from "@/lib/client-controls/store";
import { getSupportUnread } from "@/lib/support/store";
import { AppShellChrome } from "./app-shell-chrome";
import { FrozenDialog } from "./frozen-dialog";
import { NoticeBanner } from "./notice-banner";

/**
 * Server shell: resolves the signed-in account before anything renders, and
 * sends visitors without a valid session back to the sign-in page.
 *
 * A frozen account, and a client with an unread operator notice, get the
 * blocking card *instead of* the workspace chrome — not on top of it. Rendering
 * the sidebar underneath would leave eleven focusable links behind a dialog
 * that claims `aria-modal`, and would still ship the navigation structure to a
 * client who is supposed to have lost access.
 */
export async function AppShell({ children }: { area?: "client" | "admin"; children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const { locale, messages } = await getI18n();
  const [controls, supportUnread] = await Promise.all([
    getClientControls(user.id),
    getSupportUnread(user.id, "client")
  ]);
  const copy = bankingFor(locale);
  const clientCopy = clientFor(locale);
  const segment =
    controls.segment === "Private Client"
      ? messages["client.segment.private"]
      : controls.segment;
  const restriction = controls.accountsFrozen
    ? interpolate(copy.holdings.accountsRestricted, {
        reason: controls.restrictionReason ?? messages["shared.notAvailable"]
      })
    : controls.tradingFrozen
      ? interpolate(copy.holdings.tradingRestricted, {
          reason: controls.restrictionReason ?? messages["shared.notAvailable"]
        })
      : null;

  if (user.status === "frozen") {
    return (
      <FrozenDialog
        reason={user.frozenReason}
        clientNumber={user.clientNumber}
        frozenAt={user.frozenAt}
      />
    );
  }

  const unread = ((await getClientSnapshot())?.unreadNotices ?? [])
    .filter((notice) => !notice.readAt)
    .map((notice) => ({
      id: notice.id,
      title: notice.title,
      body: notice.body,
      level: notice.level,
      createdAt: new Date(notice.createdAt).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      })
    }));

  return (
    <AppShellChrome
      locale={locale}
      messages={messages}
      supportUnread={supportUnread}
      restriction={restriction}
      user={{
        displayName: user.displayName,
        initials: user.initials,
        clientNumber: user.clientNumber,
        segment
      }}
    >
      {/* An unread notice sits above the page instead of replacing it: a phone
          would otherwise open on nothing but the notice. */}
      {unread.length > 0 && (
        <NoticeBanner
          notices={unread}
          labels={{
            info: clientCopy.notifications.levelInfo,
            warning: clientCopy.notifications.levelWarning,
            critical: clientCopy.notifications.levelCritical,
            dismiss: messages["action.dismiss"]
          }}
        />
      )}
      {children}
    </AppShellChrome>
  );
}
