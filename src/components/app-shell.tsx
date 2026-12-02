import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSessionUser } from "@/lib/auth/user";
import { AppShellChrome } from "./app-shell-chrome";

/**
 * Server shell: resolves the signed-in account before anything renders, and
 * sends visitors without a valid session back to the sign-in page.
 */
export async function AppShell({ children }: { area?: "client" | "admin"; children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/");

  return (
    <AppShellChrome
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
