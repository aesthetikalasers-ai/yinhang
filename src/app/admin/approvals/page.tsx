import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandLockup } from "@/components/brand-logo";
import { getOperator } from "@/lib/operator/current";
import { operatorSignOut } from "@/lib/operator/actions";
import { listPendingApprovals } from "@/lib/operator/approvals";
import { runApprovalMaintenance } from "@/lib/operator/approval-maintenance";
import { confirmApproval, rejectApproval } from "@/lib/operator/approval-actions";

export const metadata = {
  title: "双人复核",
  robots: { index: false, follow: false }
};

const OK_MESSAGES: Record<string, string> = {
  confirmed: "复核通过，操作已执行。",
  rejected: "复核已驳回。"
};

const ERROR_MESSAGES: Record<string, string> = {
  state: "该复核已不在待处理状态。",
  self: "发起人不能确认自己的申请；请由另一名运营复核。",
  claim: "另一名运营正在处理该复核。",
  reason: "驳回必须填写原因。",
  funds: "执行失败：可用余额不足。",
  release: "驳回失败：冻结金额释放失败。",
  execute: "执行失败，复核已退回队列。"
};

const TYPE_LABELS: Record<string, string> = {
  TRANSFER: "转账审批",
  BALANCE_ADJUSTMENT: "余额调整"
};

function targetLabel(approval: {
  type: string;
  payload: Record<string, unknown>;
  targetId: string;
}): string {
  const payload = approval.payload;
  if (approval.type === "TRANSFER") {
    const from = String(payload.clientNumber ?? "客户");
    const to = String(payload.toClientNumber ?? "收款方");
    const reference = payload.reference ? ` · ${String(payload.reference)}` : "";
    return `${from} → ${to}${reference}`;
  }
  return `账户 ${String(payload.accountId ?? approval.targetId)} · ${String(payload.reference ?? "")}`;
}

export default async function AdminApprovalsPage({
  searchParams
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const { ok, error } = await searchParams;
  await runApprovalMaintenance().catch((maintenanceError) => {
    console.error("[approvals] maintenance failed", maintenanceError);
  });
  const approvals = await listPendingApprovals();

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
          <Link className="row-action" href="/admin/messages">客服会话</Link>
          <Link className="row-action" href="/admin/approvals/history">复核历史</Link>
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
          <h1 className="page-title">双人复核</h1>
          <p className="page-subtitle">
            超过金额阈值的转账与调账需要另一名运营确认；发起人不能自行确认。
          </p>
        </div>
        <span className="data-status">
          <span className="status-dot" />
          {approvals.length} 项待处理
        </span>
      </div>

      {ok && OK_MESSAGES[ok] && <p className="admin-success" role="status">{OK_MESSAGES[ok]}</p>}
      {error && ERROR_MESSAGES[error] && <p className="admin-alert" role="alert">{ERROR_MESSAGES[error]}</p>}

      {approvals.length === 0 ? (
        <section className="panel">
          <div className="module-empty">
            <p className="empty-title">暂无待处理复核</p>
            <p className="empty-copy">高金额操作提交后会出现在这里。</p>
          </div>
        </section>
      ) : (
        <section className="panel table-panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">类型</th>
                  <th scope="col">内容</th>
                  <th scope="col">金额</th>
                  <th scope="col">发起人</th>
                  <th scope="col">时间</th>
                  <th scope="col">操作</th>
                </tr>
              </thead>
              <tbody>
                {approvals.map((approval) => {
                  const isRequester = approval.requestedById === operator.id;
                  const processing = approval.status === "PROCESSING";
                  return (
                    <tr key={approval.id} className="data-row">
                      <td>{TYPE_LABELS[approval.type] ?? approval.type}</td>
                      <td>
                        <span className="cell-primary">{targetLabel(approval)}</span>
                        {processing && <span className="cell-muted">另一运营正在执行</span>}
                      </td>
                      <td className="num strong">
                        {approval.amount !== null
                          ? `${approval.amount.toFixed(2)} ${approval.currency ?? ""}`
                          : "—"}
                      </td>
                      <td>{approval.requestedByName}</td>
                      <td>
                        {new Date(approval.requestedAt).toLocaleString("zh-CN")}
                        <span className="cell-muted">
                          到期 {new Date(approval.expiresAt).toLocaleString("zh-CN")}
                        </span>
                      </td>
                      <td>
                        {processing ? (
                          <span className="status-badge status-pending">执行中</span>
                        ) : isRequester ? (
                          <span className="cell-muted">等待另一名运营确认</span>
                        ) : (
                          <div className="admin-inline-actions">
                            <form action={confirmApproval}>
                              <input type="hidden" name="approvalId" value={approval.id} />
                              <button className="primary-action" type="submit">确认执行</button>
                            </form>
                            <form action={rejectApproval} className="admin-reject-form">
                              <input type="hidden" name="approvalId" value={approval.id} />
                              <input name="reason" type="text" maxLength={500} placeholder="驳回原因" required />
                              <button className="row-action muted" type="submit">驳回</button>
                            </form>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
