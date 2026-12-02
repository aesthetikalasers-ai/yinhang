import { redirect } from "next/navigation";
import { ShieldCheck, PieChart, FileText, Users, Lock } from "lucide-react";
import { SignInForm } from "@/components/auth-forms";
import { getSessionUser } from "@/lib/auth/user";

const capabilities = [
  { icon: PieChart, title: "Consolidated oversight", copy: "Portfolio value, allocation and performance across every mandate and currency." },
  { icon: FileText, title: "Reporting and statements", copy: "Quarterly consolidated statements, valuation reports and tax summaries." },
  { icon: ShieldCheck, title: "Compliance workflow", copy: "KYC review, risk profiling and source-of-funds documentation." },
  { icon: Users, title: "Relationship servicing", copy: "Secure messaging with your relationship manager and document exchange." }
];

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) redirect("/client");

  return (
    <main className="landing">
      <header className="landing-nav">
        <div className="brand" style={{ padding: 0 }}>
          <span className="brand-mark">瑞</span>
          <span>
            <span className="brand-name block">瑞穗银行</span>
            <span className="brand-caption block">Mizuho Bank · Wealth</span>
          </span>
        </div>
        <span className="landing-nav-note">Secure client access · 24/7</span>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="eyebrow">Private banking and wealth management</span>
          <h1>瑞穗银行，审慎看待每一分财富。</h1>
          <p>
            Consolidated portfolio oversight, disciplined reporting and direct access to your
            relationship team — delivered through a single, secure platform.
          </p>
          <ul className="landing-assurance">
            <li><Lock size={13} /> Multi-factor authentication on every sign-in</li>
            <li><ShieldCheck size={13} /> Encrypted document archive and audit trail</li>
          </ul>
        </div>

        <aside className="signin-card">
          <h2>Client sign in</h2>
          <p className="signin-sub">Sign in with the email address and password registered to your account.</p>
          <SignInForm />
          <p className="signin-help">Need help? Contact your relationship manager or the private bank service desk.</p>
        </aside>
      </section>

      <section className="landing-capabilities">
        {capabilities.map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.title} className="panel landing-capability">
              <span className="shortcut-icon"><Icon size={18} /></span>
              <h2>{item.title}</h2>
              <p>{item.copy}</p>
            </article>
          );
        })}
      </section>

      <footer className="landing-footer">
        <span>瑞穗银行 · Global custody and advisory operations</span>
        <span>Values shown in the client portal are stated as at the valuation date displayed.</span>
      </footer>
    </main>
  );
}

