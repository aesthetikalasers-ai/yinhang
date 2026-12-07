import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandLockup } from "@/components/brand-logo";
import { getOperator } from "@/lib/operator/current";
import { operatorSignOut } from "@/lib/operator/actions";
import { listApprovalHistory } from "@/lib/operator/approvals";

export const metadata = {
  title: "复核历史",
  robots: { index: false, follow: false }
};

const STATUS_LABELS: Record<string, string> = {
  APPROVED: "已通过",
  REJECTED: "已驳回",
  EXPIRED: "已过期"
};

const TYPE_LABELS: Record<string, string> = {
  TRANSFER: "转账审批",
  BALANCE_ADJUSTMENT: "余额调整"
};

export default async function ApprovalHistoryPage() {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const approvals = await listApprovalHistory(100);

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
          <Link className="row-action" href="/admin/approvals">待处理复核</Link>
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
          <div className="eyebrow">运营控制台 · 合规</div>
          <h1 className="page-title">复核历史</h1>
          <p className="page-subtitle">最近 100 条已完成的双人复核，包含驳回与过期。</p>
        </div>
      </div>

      {approvals.length === 0 ? (
        <section className="panel">
          <div className="module-empty">
            <p className="empty-title">暂无历史记录</p>
          </div>
        </section>
      ) : (
        <section className="panel table-panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">类型</th>
                  <th scope="col">金额</th>
                  <th scope="col">发起人</th>
                  <th scope="col">结果</th>
                  <th scope="col">处理人</th>
                  <th scope="col">时间</th>
                  <th scope="col">原因</th>
                </tr>
              </thead>
              <tbody>
                {approvals.map((approval) => (
                  <tr key={approval.id} className="data-row">
                    <td>{TYPE_LABELS[approval.type] ?? approval.type}</td>
                    <td className="num strong" data-label="金额">
                      {approval.amount !== null
                        ? `${approval.amount.toFixed(2)} ${approval.currency ?? ""}`
                        : "—"}
                    </td>
                    <td data-label="发起人">{approval.requestedByName}</td>
                    <td data-label="结果">
                      <span
                        className={`status-badge ${
                          approval.status === "APPROVED"
                            ? "status-active"
                            : approval.status === "EXPIRED"
                              ? "status-inactive"
                              : "status-pending"
                        }`}
                      >
                        {STATUS_LABELS[approval.status] ?? approval.status}
                      </span>
                    </td>
                    <td data-label="处理人">{approval.decidedByName ?? "—"}</td>
                    <td data-label="时间">
                      {approval.decidedAt
                        ? new Date(approval.decidedAt).toLocaleString("zh-CN")
                        : "—"}
                    </td>
                    <td className="cell-muted">{approval.decisionReason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}