import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandLockup } from "@/components/brand-logo";
import { AdminSupportInbox } from "@/components/support/admin-support-inbox";
import { getOperator } from "@/lib/operator/current";
import { operatorSignOut } from "@/lib/operator/actions";
import { isSupportOversight, supportAgentNameFor } from "@/lib/support/access";
import { listMessages, listSupportThreads, markSupportRead } from "@/lib/support/store";

export const metadata = {
  title: "客服会话",
  robots: { index: false, follow: false }
};

export default async function AdminMessagesPage() {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const oversight = await isSupportOversight(operator);
  const threads = await listSupportThreads(
    oversight ? undefined : { supportAgent: supportAgentNameFor(operator) }
  );
  // Each support agent starts with their own clients; a support lead can widen
  // the view to the whole desk.
  const mine = threads.filter((thread) => thread.supportAgent === supportAgentNameFor(operator));
  const pool = oversight && mine.length > 0 ? mine : threads;
  const initial = pool.find((thread) => thread.messageCount > 0) ?? pool[0] ?? null;
  const initialClientId = initial?.clientId ?? null;

  if (initialClientId) await markSupportRead(initialClientId, "operator");
  const initialMessages = initialClientId ? await listMessages(initialClientId) : [];

  return (
    <main className="admin-shell">
      <header className="admin-bar">
        <div className="admin-auth-brand">
          <BrandLockup caption="运营控制台" height={38} />
        </div>
        <div className="admin-bar-right">
          <Link className="row-action" href="/admin">客户管理</Link>
          <Link className="row-action" href="/admin/support-agents">专属客服</Link>
          <Link className="row-action" href="/admin/kyc">身份验证</Link>
          <Link className="row-action" href="/admin/transfers">转账审批</Link>
          <span className="admin-operator">
            <strong>{operator.displayName}</strong>
            <small>{operator.email}</small>
          </span>
          <form action={operatorSignOut}>
            <button className="sign-out" type="submit">退出登录</button>
          </form>
        </div>
      </header>

      <div className="admin-client-head">
        <div>
          <div className="eyebrow">运营控制台 · 客服</div>
          <h1 className="page-title">客户会话</h1>
          <p className="page-subtitle">
            回复通过 SSE 实时推送至客户端门户，并以轮询作为兜底。
          </p>
        </div>
        <span className="data-status">
          <span className="status-dot" />
          {threads.filter((thread) => thread.unreadForOperator > 0).length} 条未读
        </span>
      </div>

      {!oversight && (
        <p className="admin-note">
          当前账号为专属客服，只显示分配给您的客户会话；未分配的客户仅客服主管可见。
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
