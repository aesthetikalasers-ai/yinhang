import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSessionUser } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n";
import { bankingFor } from "@/lib/i18n/banking-copy";
import { verifyCopyFor } from "@/lib/i18n/verify-copy";
import { getClientControls } from "@/lib/client-controls/store";
import { getSupportUnread } from "@/lib/support/store";
import { AppShellChrome } from "./app-shell-chrome";
import { FrozenDialog } from "./frozen-dialog";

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
  const verifyCopy = verifyCopyFor(locale);
  // Keep the stored English label; the client chrome translates it through
  // `segmentLabel`, so adding a new tier only needs one mapping table.
  const segment = controls.segment;
  // A partial restriction is not a frozen account: the portal stays usable and
  // only some actions are blocked. The strip carries the headline, the reason
  // stays folded behind it, and the blocked panels show the same wording inline
  // where the client actually tries to act.
  const restrictionNote = controls.restrictionReason?.trim() || messages["shared.notAvailable"];
  const restriction = controls.accountsFrozen
    ? { text: copy.ledger.errors.accountsRestricted, reason: restrictionNote, contact: true }
    : controls.tradingFrozen
      ? { text: copy.ledger.errors.tradingRestricted, reason: restrictionNote, contact: false }
      : null;

  if (user.status === "frozen") {
    return (
      <FrozenDialog
        reason={user.frozenReason}
        clientNumber={user.clientNumber}
        frozenAt={user.frozenAt}
        locale={locale}
        labels={{
          title: messages["frozen.title"],
          lead: messages["frozen.lead"],
          reason: messages["frozen.reason"],
          noReason: messages["frozen.noReason"],
          clientNumber: messages["frozen.clientNumber"],
          frozenOn: messages["frozen.frozenOn"],
          help: messages["frozen.help"],
          signOut: messages["action.signOut"]
        }}
      />
    );
  }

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
        segment,
        email: user.email,
        emailUnverified: !user.emailVerifiedAt,
        verifyCopy
      }}
    >
      {children}
    </AppShellChrome>
  );
}
