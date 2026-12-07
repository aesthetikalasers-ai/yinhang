import Link from "next/link";
import { redirect } from "next/navigation";
import { Search, UserPlus, Users } from "lucide-react";
import { BrandLockup } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { listUsers } from "@/lib/auth/store";
import {
  addSupportAgentAction,
  assignSupportAgentAction,
  operatorSignOut,
  removeSupportAgentAction
} from "@/lib/operator/actions";
import { getOperator } from "@/lib/operator/current";
import { listSupportAgents } from "@/lib/support/agents";

export const metadata = {
  title: "专属客服",
  robots: { index: false, follow: false }
};

const UNASSIGNED_FILTER = "__unassigned";

const OK_MESSAGES: Record<string, string> = {
  supportAgent: "专属客服分配已保存。",
  agent: "客服已新增。",
  agentRemoved: "客服已移除。"
};

const ERROR_MESSAGES: Record<string, string> = {
  client: "未找到该客户。",
  supportAgent: "客服分配失败，请重试。",
  agentName: "请填写有效的客服姓名。",
  agentTaken: "该客服已存在，请直接选择。",
  agentInUse: "该客服名下仍有客户，请先转交后再移除。"
};

/** Two-character initials; a Chinese single-token name keeps its first two characters. */
function initialsOf(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "—";
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export default async function AdminSupportAgentsPage({
  searchParams
}: {
  searchParams: Promise<{ ok?: string; error?: string; q?: string; agent?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const { ok, error, q: rawQuery, agent: rawAgent } = await searchParams;
  const query = (rawQuery ?? "").trim();
  const agentFilter = (rawAgent ?? "").trim();

  const [users, roster] = await Promise.all([listUsers(), listSupportAgents()]);
  const assignedNames = users
    .map((user) => user.supportAgent?.trim())
    .filter((name): name is string => Boolean(name));
  const agentNames = [...new Set([...roster.map((agent) => agent.name), ...assignedNames])].sort(
    (a, b) => a.localeCompare(b)
  );

  const assignedCount = users.filter((user) => user.supportAgent?.trim()).length;
  const unassignedCount = users.length - assignedCount;
  const average = agentNames.length > 0 ? assignedCount / agentNames.length : 0;
  const share = users.length > 0 ? Math.round((assignedCount / users.length) * 100) : 0;

  const needle = query.toLowerCase();
  const visibleUsers = query
    ? users.filter((user) =>
        [user.displayName, user.clientNumber, user.email].join(" ").toLowerCase().includes(needle)
      )
    : users;

  const unassigned = visibleUsers.filter((user) => !user.supportAgent?.trim());
  const groups = agentNames
    .map((name) => ({
      name,
      entry: roster.find((agent) => agent.name === name) ?? null,
      clients: visibleUsers.filter((user) => (user.supportAgent?.trim() ?? "") === name)
    }))
    .sort((a, b) => b.clients.length - a.clients.length || a.name.localeCompare(b.name))
    .filter((group) => {
      if (agentFilter === UNASSIGNED_FILTER) return false;
      if (agentFilter && group.name !== agentFilter) return false;
      if ((query || agentFilter) && group.clients.length === 0) return false;
      return true;
    });

  const showUnassigned = agentFilter === "" || agentFilter === UNASSIGNED_FILTER;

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
          <div className="eyebrow">运营控制台 · 专属客服</div>
          <h1 className="page-title">专属客服</h1>
          <p className="page-subtitle">
            每位客户由一位专属客服对接，可在下方按客服分组查看或转交。
          </p>
        </div>
        <span className="data-status">
          <span className="status-dot" />
          {agentNames.length} 位客服 · {assignedCount} 位客户已分配
        </span>
      </div>

      {ok && OK_MESSAGES[ok] && <p className="admin-success" role="status">{OK_MESSAGES[ok]}</p>}
      {error && ERROR_MESSAGES[error] && <p className="admin-alert" role="alert">{ERROR_MESSAGES[error]}</p>}

      <div className="admin-summary support-desk-summary">
        <article className="panel kpi-card">
          <span className="kpi-label">客服人数</span>
          <strong className="kpi-value">{agentNames.length}</strong>
          <span className="kpi-foot">每位客服可对接多位客户</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">已分配客户</span>
          <strong className="kpi-value">{assignedCount}</strong>
          <span className="kpi-foot">占全部客户 {share}%</span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">待分配客户</span>
          <strong className={`kpi-value${unassignedCount > 0 ? " negative" : ""}`}>{unassignedCount}</strong>
          <span className="kpi-foot">
            {unassignedCount > 0 ? (
              <a className="text-link" href="/admin/support-agents#unassigned">前往待分配队列</a>
            ) : (
              "全部客户已有专属客服"
            )}
          </span>
        </article>
        <article className="panel kpi-card">
          <span className="kpi-label">人均客户</span>
          <strong className="kpi-value">{average.toFixed(1)}</strong>
          <span className="kpi-foot">按已分配客户计算</span>
        </article>
      </div>

      <section className="panel support-desk-tools">
        <form className="support-desk-filter" method="get">
          <label className="module-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="搜索客户姓名、客户号或邮箱"
              aria-label="搜索客户"
            />
          </label>
          <label className="support-desk-select">
            <span className="visually-hidden">专属客服</span>
            <select name="agent" defaultValue={agentFilter}>
              <option value="">全部专属客服</option>
              {agentNames.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
              <option value={UNASSIGNED_FILTER}>未分配客户</option>
            </select>
          </label>
          <button className="primary-action" type="submit">筛选</button>
          {(query || agentFilter) && (
            <Link className="row-action" href="/admin/support-agents">清除</Link>
          )}
        </form>

        <form action={addSupportAgentAction} className="support-agent-add">
          <label className="visually-hidden" htmlFor="new-agent-name">新增客服姓名</label>
          <input
            id="new-agent-name"
            name="name"
            type="text"
            maxLength={160}
            required
            placeholder="新增客服姓名，如：林嘉怡"
          />
          <button className="primary-action" type="submit">
            <UserPlus size={14} aria-hidden="true" /> 新增客服
          </button>
        </form>
      </section>

      {showUnassigned && unassignedCount > 0 && unassigned.length > 0 && (
        <section className="panel table-panel support-desk-unassigned" id="unassigned">
          <div className="panel-head">
            <div>
              <h2 className="display-h3">
                待分配客户 <Badge variant="warning" size="sm">{unassigned.length}</Badge>
              </h2>
              <p className="caption">
                这些客户还没有专属客服；分配后，对应客服才能在自己的会话台看到该客户。
              </p>
            </div>
            <Users size={16} className="muted-icon" aria-hidden="true" />
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">客户</th>
                  <th scope="col">客户号</th>
                  <th scope="col">分配专属客服</th>
                  <th scope="col">会话</th>
                </tr>
              </thead>
              <tbody>
                {unassigned.map((user) => (
                  <tr key={user.id} className="data-row">
                    <td>
                      <span className="cell-primary">{user.displayName}</span>
                      <span className="cell-muted">{user.email}</span>
                    </td>
                    <td data-label="客户号">{user.clientNumber}</td>
                    <td data-label="分配专属客服">
                      {agentNames.length === 0 ? (
                        <span className="cell-muted">请先在工具栏新增客服</span>
                      ) : (
                        <form className="support-assign-form" action={assignSupportAgentAction}>
                          <input type="hidden" name="userId" value={user.id} />
                          <select
                            name="supportAgent"
                            defaultValue=""
                            aria-label={`${user.clientNumber} 的专属客服`}
                            required
                          >
                            <option value="" disabled>选择客服…</option>
                            {agentNames.map((name) => (
                              <option key={name} value={name}>{name}</option>
                            ))}
                          </select>
                          <button className="row-action" type="submit">分配</button>
                        </form>
                      )}
                    </td>
                    <td>
                      <Link className="row-action" href={`/admin/messages?clientId=${user.id}`}>打开</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {agentFilter === UNASSIGNED_FILTER && unassigned.length === 0 && (
        <section className="panel module-empty">
          <span className="empty-icon"><Users size={18} aria-hidden="true" /></span>
          <p className="empty-title">
            {unassignedCount === 0 ? "待分配队列为空" : "没有匹配的待分配客户"}
          </p>
          <p className="empty-copy">
            {unassignedCount === 0
              ? "全部客户都已有专属客服。"
              : "调整搜索条件，或清除筛选查看全部待分配客户。"}
          </p>
        </section>
      )}

      {agentFilter !== UNASSIGNED_FILTER && (
        <>
          <div className="section-heading">
            <div>
              <h2 className="display-h2">客服与客户</h2>
              <p className="caption">按客服分组查看每位客服对接的客户，可在组内直接转交。</p>
            </div>
            <span className="panel-note">{groups.length} 个分组</span>
          </div>

          {groups.length === 0 ? (
            <section className="panel module-empty">
              <span className="empty-icon"><Users size={18} aria-hidden="true" /></span>
              <p className="empty-title">{agentFilter || query ? "没有匹配的客服分组" : "还没有专属客服"}</p>
              <p className="empty-copy">
                {agentFilter || query
                  ? "调整筛选条件，或清除筛选查看全部。"
                  : "在上方“新增客服”填写姓名，然后把客户分配给他/她。"}
              </p>
            </section>
          ) : (
            <div className="support-agent-grid">
              {groups.map((group) => (
                <article className="panel support-agent-card" key={group.name}>
                  <div className="support-agent-card-head">
                    <span className="avatar support-avatar" aria-hidden="true">{initialsOf(group.name)}</span>
                    <div className="support-agent-card-title">
                      <h3>{group.name}</h3>
                      <p>{group.clients.length} 位客户</p>
                    </div>
                    {group.entry && group.clients.length === 0 && (
                      <form action={removeSupportAgentAction}>
                        <input type="hidden" name="agentId" value={group.entry.id} />
                        <button className="row-action" type="submit">移除</button>
                      </form>
                    )}
                  </div>
    
                  {group.clients.length === 0 ? (
                    <p className="support-agent-empty">
                      暂无客户。把待分配客户分配给他/她后，会显示在这里。
                    </p>
                  ) : (
                    <ul className="support-agent-client-list">
                      {group.clients.map((client) => (
                        <li key={client.id}>
                          <div className="support-agent-client-main">
                            <strong>{client.displayName}</strong>
                            <small>{client.clientNumber} · {client.email}</small>
                          </div>
                          <div className="support-agent-client-actions">
                            <Link className="row-action" href={`/admin/messages?clientId=${client.id}`}>会话</Link>
                            <Link className="row-action" href={`/admin/clients/${client.id}`}>资料</Link>
                            <form className="support-assign-form" action={assignSupportAgentAction}>
                              <input type="hidden" name="userId" value={client.id} />
                              <select
                                name="supportAgent"
                                defaultValue={group.name}
                                aria-label={`${client.clientNumber} 的专属客服`}
                              >
                                <option value="">未分配</option>
                                {agentNames.map((name) => (
                                  <option key={name} value={name}>{name}</option>
                                ))}
                              </select>
                              <button className="row-action" type="submit">转交</button>
                            </form>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}

