import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSessionUser } from "@/lib/auth/user";
import { listNotices } from "@/lib/notification/store";
import { AppShellChrome } from "./app-shell-chrome";
import { FrozenDialog } from "./frozen-dialog";
import { NoticeDialog } from "./notice-dialog";

/**
 * Server shell: resolves the signed-in account before anything renders, and
 * sends visitors without a valid session back to the sign-in page.
 *
 * A frozen account keeps its session but loses the workspace: the page content
 * is never rendered, so no balances or documents reach the browser.
 *
 * An unread operator notice takes precedence over the page for the same
 * reason — the client acknowledges it before any account data is mounted.
 */
export async function AppShell({ children }: { area?: "client" | "admin"; children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const frozen = user.status === "frozen";
  const unread = frozen
    ? []
    : (await listNotices(user.id))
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
      user={{
        displayName: user.displayName,
        initials: user.initials,
        clientNumber: user.clientNumber,
        segment: "Private Client"
      }}
    >
      {frozen ? (
        <FrozenDialog
          reason={user.frozenReason}
          clientNumber={user.clientNumber}
          frozenAt={user.frozenAt}
        />
      ) : unread.length > 0 ? (
        <NoticeDialog notices={unread} />
      ) : (
        children
      )}
    </AppShellChrome>
  );
}
