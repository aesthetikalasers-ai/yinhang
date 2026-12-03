import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { BrandLockup } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { isDatabaseConfigured } from "@/lib/db";
import { isDocumentExpired } from "@/lib/kyc/policy";
import { getKycOverview, listKycQueue } from "@/lib/kyc/store";
import { reviewKycAction } from "@/lib/kyc/actions";
import { getOperator } from "@/lib/operator/current";
import { operatorSignOut } from "@/lib/operator/actions";
import { dualApprovalEnabled } from "@/lib/operator/approval-policy";

export const metadata = {
  title: "身份验证审核",
  robots: { index: false, follow: false }
};

const STATUS_LABELS: Record<string, string> = {
  NOT_STARTED: "未开始",
  DRAFT: "草稿",
  SUBMITTED: "已提交",
  UNDER_REVIEW: "审核中",
  ADDITIONAL_INFORMATION_REQUIRED: "需补充材料",
  APPROVED: "已通过",
  REJECTED: "已驳回",
  EXPIRED: "已过期"
};

const ERROR_MESSAGES: Record<string, string> = {
  kyc: "审核失败，请重试。",
  kycnote: "驳回或要求补充材料时必须填写原因（至少 3 个字）。",
  kycstate: "当前状态不可审核；仅“已提交 / 审核中”可以作出决定。",
  kycexpired: "存在已过期的证件，不能通过；请要求客户更新证件或填写新的有效期。",
  kycdate: "有效期格式不正确。"
};

const OK_MESSAGES: Record<string, string> = {
  kyc: "已有 1 位客户完成身份验证审核。"
};

const shortDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("zh-CN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export default async function AdminKycPage({
  searchParams
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const { ok, error } = await searchParams;

  // Without a database there is no KYC record at all; say so instead of
  // rendering an empty queue that looks like "nobody submitted".
  const queue = isDatabaseConfigured() ? await listKycQueue().catch(() => []) : [];

  // Expired documents block an approval, so flag them before the operator clicks.
  const withExpiry = await Promise.all(
    queue.map(async (entry) => {
      const overview = await getKycOverview(entry.clientId).catch(() => null);
      const expired = overview?.documents.some((document) => isDocumentExpired(document.expiresAt)) ?? false;
      return { ...entry, expired };
    })
  );

  return (
    <main className="admin-shell">
      <header className="admin-bar">
        <div className="admin-auth-brand">
          <BrandLockup caption="运营控制台" height={38} />
        </div>
        <div className="admin-bar-right">
          <Link className="row-action" href="/admin">客户管理</Link>
          <Link className="row-action" href="/admin/transfers">转账审批</Link>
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
          <div className="eyebrow">运营控制台 · 身份验证</div>
          <h1 className="page-title">身份验证审核</h1>
          <p className="page-subtitle">
            客户提交材料后在此排队；也可以直接为客户认证——从「客户管理」进入客户档案，在身份验证区块作出决定。
          </p>
        </div>
        <span className="data-status">
          <span className="status-dot" />
          {withExpiry.length} 位待审核
        </span>
      </div>

      {ok && OK_MESSAGES[ok] && <p className="admin-success" role="status">{OK_MESSAGES[ok]}</p>}
      {error && ERROR_MESSAGES[error] && <p className="admin-alert" role="alert">{ERROR_MESSAGES[error]}</p>}

      {!isDatabaseConfigured() && (
        <p className="admin-alert" role="alert">
          当前部署未配置数据库，身份验证记录不可用。
        </p>
      )}

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">待审核队列</h2>
            <p className="section-caption">按提交时间排列，最早提交的排在最前。</p>
          </div>
          <ShieldCheck size={16} className="muted-icon" aria-hidden="true" />
        </div>

        {withExpiry.length === 0 ? (
          <div className="module-empty">
            <p className="empty-title">暂无待审核客户</p>
            <p className="empty-copy">
              客户提交材料后会在此显示。如需直接认证，请到「客户管理」打开客户档案，在身份验证区块选择“通过”。
            </p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">客户</th>
                  <th scope="col">客户号</th>
                  <th scope="col">文件</th>
                  <th scope="col">状态</th>
                  <th scope="col">提交时间</th>
                  <th scope="col">审核</th>
                </tr>
              </thead>
              <tbody>
                {withExpiry.map((entry) => (
                  <tr key={entry.clientId} className="data-row">
                    <td>
                      <span className="cell-primary">{entry.displayName}</span>
                      <span className="cell-muted">{entry.email}</span>
                    </td>
                    <td>{entry.clientNumber}</td>
                    <td>
                      {entry.documentCount} 份
                      {entry.expired && <span className="cell-danger"> · 含已过期证件</span>}
                    </td>
                    <td>
                      <Badge variant="warning" size="sm">
                        {STATUS_LABELS[entry.status] ?? entry.status}
                      </Badge>
                    </td>
                    <td>{shortDate(entry.submittedAt)}</td>
                    <td>
                      <form className="admin-kyc-review" action={reviewKycAction}>
                        <input type="hidden" name="clientId" value={entry.clientId} />
                        <input type="hidden" name="returnTo" value="/admin/kyc" />
                        <select name="decision" defaultValue="APPROVE" aria-label={`${entry.clientNumber} 的审核决定`}>
                          <option value="APPROVE">通过</option>
                          <option value="REQUEST_INFO">要求补充材料</option>
                          <option value="REJECT">驳回</option>
                        </select>
                        <input
                          name="note"
                          type="text"
                          maxLength={1000}
                          placeholder="原因（驳回或补充材料必填）"
                          aria-label={`${entry.clientNumber} 的审核备注`}
                        />
                        <input name="expiresAt" type="date" aria-label={`${entry.clientNumber} 的证件有效期`} />
                        <button className="row-action" type="submit">提交</button>
                        <Link className="text-link" href={`/admin/clients/${entry.clientId}#kyc`}>
                          查看文件
                        </Link>
                      </form>
                    </td>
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