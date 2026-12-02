import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSessionUser } from "@/lib/auth/user";
import { AppShellChrome } from "./app-shell-chrome";
import { FrozenDialog } from "./frozen-dialog";

/**
 * Server shell: resolves the signed-in account before anything renders, and
 * sends visitors without a valid session back to the sign-in page.
 *
 * A frozen account keeps its session but loses the workspace: the page content
 * is never rendered, so no balances or documents reach the browser.
 */
export async function AppShell({ children }: { area?: "client" | "admin"; children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const frozen = user.status === "frozen";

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
      ) : (
        children
      )}
    </AppShellChrome>
  );
}
