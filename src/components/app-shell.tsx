import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSessionUser } from "@/lib/auth/user";
import { getClientSnapshot } from "@/lib/client-snapshot";
import { getI18n } from "@/lib/i18n";
import { AppShellChrome } from "./app-shell-chrome";
import { FrozenDialog } from "./frozen-dialog";
import { NoticeDialog } from "./notice-dialog";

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

  if (unread.length > 0) return <NoticeDialog notices={unread} />;

  return (
    <AppShellChrome
      locale={locale}
      messages={messages}
      user={{
        displayName: user.displayName,
        initials: user.initials,
        clientNumber: user.clientNumber,
        segment: "Private Client"
      }}
    >
      {children}
    </AppShellChrome>
  );
}
