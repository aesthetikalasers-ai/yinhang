import { LogOut } from "lucide-react";
import { signOut } from "@/lib/auth/actions";

/**
 * Submits to a server action, so sign-out also works without client JavaScript.
 *
 * The label is wrapped so narrow viewports can collapse the control to its icon;
 * the button keeps its accessible name in that case.
 */
export function SignOutButton({ label = "Sign out" }: { label?: string }) {
  return (
    <form action={signOut}>
      <button className="sign-out" type="submit" aria-label={label} title={label}>
        <LogOut size={13} aria-hidden="true" />
        <span className="sign-out-label">{label}</span>
      </button>
    </form>
  );
}