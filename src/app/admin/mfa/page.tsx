import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { BrandLockup } from "@/components/brand-logo";
import { OperatorMfaChallengeForm } from "@/components/admin/operator-mfa-forms";
import { readOperatorMfaChallenge } from "@/lib/operator/mfa-challenge";

export const metadata: Metadata = { title: "运营两步验证", robots: { index: false, follow: false } };

export default async function AdminMfaPage() {
  const challenge = await readOperatorMfaChallenge();
  if (!challenge) redirect("/admin/login");

  return (
    <main className="landing">
      <header className="landing-nav">
        <Link href="/admin/login" className="brand" style={{ padding: 0 }}>
          <BrandLockup caption="运营控制台" height={42} />
        </Link>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="eyebrow">Restricted area</span>
          <h1>两步验证</h1>
          <p>请输入身份验证器中的六位验证码，或使用恢复码。</p>
        </div>
        <aside className="signin-card">
          <h2>两步验证</h2>
          <OperatorMfaChallengeForm />
        </aside>
      </section>
    </main>
  );
}