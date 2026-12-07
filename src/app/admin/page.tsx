import Link from "next/link";
import { redirect } from "next/navigation";
import { getOperator } from "@/lib/operator/current";
import { freezeClient, operatorSignOut, sendNotice, unfreezeClient } from "@/lib/operator/actions";
import { listUsers } from "@/lib/auth/store";
import { listTransferRequests } from "@/lib/transfers/store";
import { listKycQueue } from "@/lib/kyc/store";
import { listAudit } from "@/lib/audit/store";
import { BrandLockup } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { isDatabaseConfigured } from "@/lib/db";
import { dualApprovalEnabled } from "@/lib/operator/approval-policy";

export const metadata = {
  title: "运营控制台",
  robots: { index: false, follow: false }
};

const ERROR_MESSAGES: Record<string, string> = {
  reason: "必须填写冻结原因，该原因会展示给客户。",
  client: "未找到该客户。",
  notice: "通知需要同时填写标题与正文。"
};

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("zh-CN", { day: "2-digit", month: "short", year: "numeric" });

export default async function AdminPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; ok?: string; n?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const { error, ok, n } = await searchParams;
  const users = [...(await listUsers())].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const frozenCount = users.filter((user) => user.status === "frozen").length;
  const supportAgentCount = new Set(
    users.map((user) => user.supportAgent?.trim()).filter((name): name is string => Boolean(name))
  ).size;
  const unassignedAgentCount = users.filter((user) => !user.supportAgent?.trim()).length;
  const pendingTransfers = (await listTransferRequests("PENDING")).length;
  const audit = await listAudit({ limit: 8 });
  const kycQueue = isDatabaseConfigured() ? await listKycQueue().catch(() => []) : [];
  const kycPending = kycQueue.length;

  return (
    <main className="admin-shell">
      <header className="admin-bar">
        <div className="admin-auth-brand">
          <BrandLockup caption="运营控制台" height={38} />
        </div>
        <div className="admin-bar-right">
          <Badge
            variant={isDatabaseConfigured() ? "positive" : "warning"}
            size="sm"
            className="self-center"
          >
            {isDatabaseConfigured() ? "数据源 · PostgreSQL" : "数据源 · 临时文件"}
          </Badge>
          <Link className="row-action" href="/admin/support-agents">专属客服</Link>
          <Link className="row-action" href="/admin/kyc">
            身份验证{kycPending > 0 ? `（${kycPending}）` : ""}
          </Link>
          <Link className="row-action" href="/admin/messages">客服会话</Link>
          <Link className="row-action" href="/admin/transfers">转账审批{pendingTransfers > 0 ? `（${pendingTransfers}）` : ""}</Link>
          {dualApprovalEnabled() && <Link className="row-action" href="/admin/approvals">双人复核</Link>}
          <Link className="row-action" href="/admin/security">两步验证</Link>
          <span className="admin-operator">
            <strong>{operator.displayName}</strong>
            <small>{operator.email}</small>
          </span>
          <form action={operatorSignOut}>
            <button className="sign-out" type="submit">退出登录</button>
          </form>
        </div>
      </header>

      {error && ERROR_MESSAGES[error] && (
        <p className="admin-alert" role="alert">{ERROR_MESSAGES[error]}</p>
      )}

      {ok === "notice" && (
        <p className="admin-success" role="status">
         已向 {n ?? "0"} 位客户送达通知。
        </p>
      )}

      <div className="admin-summary">
        <article className="panel kpi-card">
          <span className="kpi-label">客户数</span>
          <strong className="kpi-value">{users.length}</strong>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">已冻结</span>
          <strong className="kpi-value">{frozenCount}</strong>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">正常</span>
          <strong className="kpi-value">{users.length - frozenCount}</strong>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">专属客服</span>
          <strong className="kpi-value">{supportAgentCount}</strong>
          <span className="kpi-foot">
            {unassignedAgentCount > 0 ? (
              <Link className="text-link" href="/admin/support-agents">
                {unassignedAgentCount} 位客户未分配
              </Link>
            ) : (
              "全部客户已分配"
            )}
          </span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">待审批转账</span>
          <strong className="kpi-value">{pendingTransfers}</strong>
          <span className="kpi-foot">等待运营审批</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">待审核身份验证</span>
          <strong className={`kpi-value${kycPending > 0 ? " negative" : ""}`}>{kycPending}</strong>
          <span className="kpi-foot">
            {kycPending > 0 ? <Link className="text-link" href="/admin/kyc">前往审核</Link> : "无待办"}
          </span>
        </article>
      </div>

      <section className="panel admin-notice-panel">
        <div className="panel-head">
          <div>
            <h2 className="display-h3">向全体客户发送通知</h2>
            <p className="caption">
              客户下次打开门户时以弹窗展示
            </p>
          </div>
        </div>
        <form className="admin-notice-form" action={sendNotice}>
          <input type="hidden" name="audience" value="all" />
          <label className="ledger-field">
            <span>标题</span>
            <input name="title" type="text" maxLength={160} required placeholder="系统维护通知" />
          </label>
          <label className="ledger-field">
            <span>级别</span>
            <select name="level" defaultValue="info">
              <option value="info">通知</option>
              <option value="warning">提醒</option>
              <option value="critical">严重</option>
            </select>
          </label>
          <label className="ledger-field admin-notice-body">
            <span>正文</span>
            <textarea
              name="body"
              rows={3}
              maxLength={2000}
              required
              placeholder="请说明变更内容，以及客户需要执行的操作。"
            />
          </label>
          <button className="primary-action" type="submit">发送给全部客户</button>
        </form>
      </section>

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="display-h3">客户账户</h2>
            <p className="caption">冻结后，客户下一次请求将被拦截</p>
          </div>
          <span className="panel-note">{users.length} 条记录</span>
        </div>
        <div className="profile-actions" style={{ padding: "0 22px 16px" }}>
          <Link className="primary-action" href="/admin/clients/new">新建客户</Link>
        </div>

        {users.length === 0 ? (
          <div className="module-empty">
            <p className="empty-title">暂无客户账户</p>
            <p className="empty-copy">有客户在门户注册后，账户将在此显示。</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>客户</th>
                  <th>客户号</th>
                  <th>专属客服</th>
                  <th>开户时间</th>
                  <th>状态</th>
                  <th aria-label="操作" />
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const frozen = user.status === "frozen";
                  return (
                    <tr key={user.id} className="data-row">
                      <td>
                        <span className="cell-primary">{user.displayName}</span>
                        <span className="cell-muted">{user.email}</span>
                      </td>
                      <td data-label="客户号">{user.clientNumber}</td>
                      <td data-label="专属客服">
                        {user.supportAgent?.trim() ? (
                          <Badge variant="positive" size="sm">{user.supportAgent}</Badge>
                        ) : (
                          <Link className="row-action" href="/admin/support-agents">未分配</Link>
                        )}
                      </td>
                      <td data-label="开户时间">{shortDate(user.createdAt)}</td>
                      <td data-label="状态">
                        <Badge variant={frozen ? "warning" : "positive"} size="sm">
                          {frozen ? "已冻结" : "正常"}
                        </Badge>
                        {frozen && user.frozenReason && (
                          <span className="cell-muted">{user.frozenReason}</span>
                        )}
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          <Link className="row-action" href={`/admin/clients/${user.id}`}>管理</Link>
                          {frozen ? (
                            <form action={unfreezeClient}>
                              <input type="hidden" name="userId" value={user.id} />
                              <button className="row-action" type="submit">解冻</button>
                            </form>
                          ) : (
                            <form className="admin-freeze" action={freezeClient}>
                              <input type="hidden" name="userId" value={user.id} />
                              <input
                                name="reason"
                                type="text"
                                placeholder="冻结原因（客户可见）"
                                maxLength={200}
                                required
                                aria-label={`${user.displayName} 的冻结原因`}
                              />
                              <button className="row-action" type="submit">冻结</button>
                            </form>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="display-h3">最近运营操作</h2>
            <p className="caption">记录资料修改、权限限制、余额调整与转账审批。</p>
          </div>
        </div>
        {audit.length === 0 ? (
          <div className="module-empty">
            <p className="empty-title">暂无运营操作</p>
            <p className="empty-copy">客户记录发生变更后将在此显示。</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>操作人</th>
                  <th>动作</th>
                  <th>对象</th>
                  <th>详情</th>
                </tr>
              </thead>
              <tbody>
                {audit.map((entry) => (
                  <tr key={entry.id} className="data-row">
                    <td>{new Date(entry.createdAt).toLocaleString("zh-CN")}</td>
                    <td data-label="操作人">{entry.actorName}</td>
                    <td data-label="动作">{entry.action}</td>
                    <td data-label="对象">{entry.targetLabel}</td>
                    <td>{entry.detail}</td>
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