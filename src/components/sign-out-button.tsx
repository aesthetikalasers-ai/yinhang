import { LogOut } from "lucide-react";
import { signOut } from "@/lib/auth/actions";

/** Submits to a server action, so sign-out also works without client JavaScript. */
export function SignOutButton() {
  return (
    <form action={signOut}>
      <button className="sign-out" type="submit">
        <LogOut size={13} aria-hidden="true" />
        <span>Sign out</span>
      </button>
    </form>
  );
}