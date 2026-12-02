import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { RegisterForm } from "@/components/auth-forms";
import { getSessionUser } from "@/lib/auth/user";

export const metadata = {
  title: "Open an account · 瑞穗银行"
};

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) redirect("/client");

  return (
    <main className="landing">
      <header className="landing-nav">
        <Link href="/" className="brand" style={{ padding: 0 }}>
          <span className="brand-mark">瑞</span>
          <span>
            <span className="brand-name block">瑞穗银行</span>
            <span className="brand-caption block">Mizuho Bank · Wealth</span>
          </span>
        </Link>
        <span className="landing-nav-note">Client onboarding · 24/7</span>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="eyebrow">Client onboarding</span>
          <h1>开立您的财富管理账户。</h1>
          <p>
            Register once to receive your client number. Accounts, positions and statements appear
            in the portal as soon as they are opened by your relationship team.
          </p>
          <ul className="landing-assurance">
            <li><Lock size={13} /> Passwords are salted and hashed — never stored in plain text</li>
            <li><ShieldCheck size={13} /> Each sign-in issues a signed, HttpOnly session</li>
          </ul>
        </div>

        <aside className="signin-card">
          <h2>Create your account</h2>
          <p className="signin-sub">
            Your name and email address are used exactly as entered on every statement and report.
          </p>
          <RegisterForm />
          <p className="signin-help">
            Already registered? <Link href="/">Sign in</Link>
          </p>
        </aside>
      </section>
    </main>
  );
}
