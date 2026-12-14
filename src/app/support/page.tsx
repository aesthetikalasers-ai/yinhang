import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/user";
import { BrandLockup } from "@/components/brand-logo";
import { LoginHelp } from "@/components/support/login-help";

export const metadata = { robots: { index: false, follow: false } };

export default async function SupportPage({
  searchParams
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  if (await getSessionUser()) redirect("/client/messages");

  const { from } = await searchParams;
  const cameFromRegistration = from === "register";

  return (
    <main className="landing">
      <header className="landing-nav">
        <Link href="/" className="brand" style={{ padding: 0 }}>
          <BrandLockup caption="Private banking" height={42} />
        </Link>
      </header>
      <LoginHelp />
      <nav style={{ textAlign: "center" }}>
        <Link className="secondary-action large" href={cameFromRegistration ? "/register" : "/"}>
          {cameFromRegistration ? "Back to registration" : "Back to sign in"}
        </Link>
      </nav>
    </main>
  );
}
