import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandLockup } from "@/components/brand-logo";
import { AdminSupportInbox } from "@/components/support/admin-support-inbox";
import { getOperator } from "@/lib/operator/current";
import { operatorSignOut } from "@/lib/operator/actions";
import { isSupportOversight, supportAgentNameFor } from "@/lib/support/access";
import { listMessages, listSupportThreads, markSupportRead } from "@/lib/support/store";

export const metadata = {
  title: "Support conversations",
  robots: { index: false, follow: false }
};

export default async function AdminMessagesPage({
  searchParams
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const { clientId: requestedClientId } = await searchParams;
  const oversight = await isSupportOversight(operator);
  const threads = await listSupportThreads(
    oversight ? undefined : { supportAgent: supportAgentNameFor(operator) }
  );
  // Each support agent starts with their own clients; a support lead can widen
  // the view to the whole desk.
  const mine = threads.filter((thread) => thread.supportAgent === supportAgentNameFor(operator));
  const pool = oversight && mine.length > 0 ? mine : threads;
  // A link from the assignment desk or a client record opens that thread
  // directly, but only if it belongs to the visible set.
  const requested = requestedClientId
    ? threads.find((thread) => thread.clientId === requestedClientId) ?? null
    : null;
  const initial = requested ?? pool.find((thread) => thread.messageCount > 0) ?? pool[0] ?? null;
  const initialClientId = initial?.clientId ?? null;

  if (initialClientId) await markSupportRead(initialClientId, "operator");
  const initialMessages = initialClientId ? await listMessages(initialClientId) : [];

  return (
    <main className="admin-shell">
      <header className="admin-bar">
        <div className="admin-auth-brand">
          <BrandLockup caption="Operations console" height={38} />
        </div>
        <div className="admin-bar-right">
          <Link className="row-action" href="/admin">Customers</Link>
          <Link className="row-action" href="/admin/support-agents">Support agents</Link>
          <Link className="row-action" href="/admin/kyc">Identity review</Link>
          <Link className="row-action" href="/admin/transfers">Transfer approvals</Link>
          <span className="admin-operator">
            <strong>{operator.displayName}</strong>
            <small>{operator.email}</small>
          </span>
          <form action={operatorSignOut}>
            <button className="sign-out" type="submit">Sign out</button>
          </form>
        </div>
      </header>

      <div className="admin-client-head">
        <div>
          <div className="eyebrow">Operations · Support</div>
          <h1 className="page-title">Support conversations</h1>
          <p className="page-subtitle">
            View customer and guest conversations and reply from the support desk.
          </p>
        </div>
      </div>

      {!oversight && (
        <p className="admin-note">
          This inbox shows your assigned customers.
        </p>
      )}

      <AdminSupportInbox
        initialThreads={threads}
        initialClientId={initialClientId}
        initialMessages={initialMessages}
        viewerName={operator.displayName}
        canViewAll={oversight}
      />
    </main>
  );
}
