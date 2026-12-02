import { LogOut } from "lucide-react";
import { signOut } from "@/lib/auth/actions";

/** Submits to a server action, so sign-out also works without client JavaScript. */
export function SignOutButton({ label = "Sign out" }: { label?: string }) {
  return (
    <form action={signOut}>
      <button className="sign-out" type="submit">
        <LogOut size={13} aria-hidden="true" />
        <span>{label}</span>
      </button>
    </form>
  );
}