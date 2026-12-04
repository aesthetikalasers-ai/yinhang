import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandLockup } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/format";
import { getOperator } from "@/lib/operator/current";
import { approveTransfer, operatorSignOut, rejectTransfer } from "@/lib/operator/actions";
import { listTransferRequests } from "@/lib/transfers/store";
import { dualApprovalEnabled } from "@/lib/operator/approval-policy";

export const metadata = {
  title: "转账审批",
  robots: { index: false, follow: false }
};

const ERROR_MESSAGES: Record<string, string> = {
  state: "该申请已不在待审批状态，请刷新后重试。",
  hold: "缺少冻结流水引用，无法完成结算。",
  funds: "转出账户可用余额不足。",
  settle: "转账结算失败，申请仍保持待审批。",
  release: "冻结金额释放失败，申请仍保持待审批。",
  reason: "必须填写驳回原因，并会写入审计日志。",
  selfapprove: "发起审批的运营不能确认自己的申请；请由另一名运营到“双人复核”确认。",
  processing: "另一名运营正在执行该复核。",
  claim: "复核已被其他运营领取，请刷新。"
};

const OK_MESSAGES: Record<string, string> = {
  approved: "转账已审批并完成结算。",
  rejected: "转账已驳回，冻结金额已释放。",
  approval: "已提交双人复核，等待另一名运营确认。"
};

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("zh-CN", { day: "2-digit", month: "short", year: "numeric" });

export default async function AdminTransfersPage({
  searchParams
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const { ok, error } = await searchParams;
  const all = await listTransferRequests();
  const pending = all.filter((request) => request.status === "PENDING");
  const decided = all.filter((request) => request.status !== "PENDING");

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
          <Link className="row-action" href="/admin/messages">客服会话</Link>
          {dualApprovalEnabled() && <Link className="row-action" href="/admin/approvals">双人复核</Link>}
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
          <div className="eyebrow">运营控制台 · 转账审批</div>
          <h1 className="page-title">转账审批</h1>
          <p className="page-subtitle">
            客户发起转账时会冻结可用现金。审批通过后完成结算并贷记收款方；驳回则释放冻结金额。
          </p>
        </div>
        <span className="data-status">
          <span className="status-dot" />
          {pending.length} 笔待审批
        </span>
      </div>

      {ok && OK_MESSAGES[ok] && <p className="admin-success" role="status">{OK_MESSAGES[ok]}</p>}
      {error && ERROR_MESSAGES[error] && <p className="admin-alert" role="alert">{ERROR_MESSAGES[error]}</p>}

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">待审批申请</h2>
            <p className="section-caption">审批完成前，冻结资金不可供客户使用。</p>
          </div>
          <span className="panel-note">{pending.length} 笔等待处理</span>
        </div>
        {pending.length === 0 ? (
          <div className="module-empty">
            <p className="empty-title">暂无待审批转账</p>
            <p className="empty-copy">客户提交转账申请后将在此实时显示。</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>客户</th>
                  <th>转出账户</th>
                  <th>转入账户</th>
                  <th className="num">金额</th>
                  <th>附言</th>
                  <th>申请时间</th>
                  <th>审批</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((request) => (
                  <tr key={request.id} className="data-row">
                    <td>
                      <span className="cell-primary">{request.clientName}</span>
                      <span className="cell-muted">{request.clientNumber}</span>
                    </td>
                    <td>
                      <span className="cell-primary">{request.fromAccountMasked}</span>
                      <span className="cell-muted">{request.currency}</span>
                    </td>
                    <td>
                      <span className="cell-primary">{request.toClientNumber}</span>
                      <span className="cell-muted">{request.toClientName} · {request.toAccountMasked}</span>
                    </td>
                    <td className="num strong">{formatMoney(request.amount, request.currency)}</td>
                    <td>{request.reference || "—"}</td>
                    <td>{shortDate(request.requestedAt)}</td>
                    <td>
                      <div className="admin-row-actions">
                        <form action={approveTransfer}>
                          <input type="hidden" name="requestId" value={request.id} />
                          <button className="row-action" type="submit">通过</button>
                        </form>
                        <form className="admin-freeze" action={rejectTransfer}>
                          <input type="hidden" name="requestId" value={request.id} />
                          <input
                            name="reason"
                            type="text"
                            maxLength={200}
                            required
                            placeholder="驳回原因"
                            aria-label={`${request.clientNumber} 的驳回原因`}
                          />
                          <button className="row-action" type="submit">驳回</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>


      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">审批历史</h2>
            <p className="section-caption">已通过与已驳回的申请，按时间倒序。</p>
          </div>
        </div>
        {decided.length === 0 ? (
          <div className="module-empty">
            <p className="empty-title">暂无审批记录</p>
            <p className="empty-copy">处理完成的转账将在此显示。</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>客户</th>
                  <th className="num">金额</th>
                  <th>状态</th>
                  <th>审批人</th>
                  <th>审批时间</th>
                  <th>原因</th>
                </tr>
              </thead>
              <tbody>
                {decided.map((request) => (
                  <tr key={request.id} className="data-row">
                    <td>
                      <span className="cell-primary">{request.clientName}</span>
                      <span className="cell-muted">{request.clientNumber}</span>
                    </td>
                    <td className="num">{formatMoney(request.amount, request.currency)}</td>
                    <td>
                      <Badge variant={request.status === "APPROVED" ? "positive" : "negative"} size="sm">
                        {request.status === "APPROVED" ? "已通过" : "已驳回"}
                      </Badge>
                    </td>
                    <td>{request.decidedBy ?? "—"}</td>
                    <td>{request.decidedAt ? shortDate(request.decidedAt) : "—"}</td>
                    <td>{request.decisionReason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

