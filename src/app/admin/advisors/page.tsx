import Link from "next/link";
import { redirect } from "next/navigation";
import { Users } from "lucide-react";
import { BrandLockup } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { listUsers } from "@/lib/auth/store";
import { assignAdvisorAction, operatorSignOut } from "@/lib/operator/actions";
import { getOperator } from "@/lib/operator/current";

export const metadata = {
  title: "客户顾问",
  robots: { index: false, follow: false }
};

const ERROR_MESSAGES: Record<string, string> = {
  client: "未找到该客户。",
  advisor: "顾问分配失败，请重试。"
};

const UNASSIGNED = "未分配";

export default async function AdminAdvisorsPage({
  searchParams
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const { ok, error } = await searchParams;
  const users = [...(await listUsers())].sort((a, b) =>
    (a.advisor ?? "~").localeCompare(b.advisor ?? "~")
  );

  // One row per advisor, so the desk can see the book each one carries.
  const books = new Map<string, typeof users>();
  for (const user of users) {
    const key = user.advisor?.trim() || UNASSIGNED;
    books.set(key, [...(books.get(key) ?? []), user]);
  }
  const advisors = [...books.entries()].sort((a, b) => b[1].length - a[1].length);
  const knownNames = advisors.map(([name]) => name).filter((name) => name !== UNASSIGNED);

  return (
    <main className="admin-shell">
      <header className="admin-bar">
        <div className="admin-auth-brand">
          <BrandLockup caption="运营控制台" height={38} />
        </div>
        <div className="admin-bar-right">
          <Link className="row-action" href="/admin">客户管理</Link>
          <Link className="row-action" href="/admin/advisors">客户顾问</Link>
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
          <div className="eyebrow">运营控制台 · 客户顾问</div>
          <h1 className="page-title">客户顾问</h1>
          <p className="page-subtitle">每位客户对应一位顾问，分配后客户在门户中看到的顾问即为该负责人。</p>
        </div>
        <span className="data-status">
          <span className="status-dot" />
          {advisors.filter(([name]) => name !== UNASSIGNED).length} 位顾问 · {users.length} 位客户
        </span>
      </div>

      {ok === "advisor" && <p className="admin-success" role="status">顾问分配已保存。</p>}
      {error && ERROR_MESSAGES[error] && <p className="admin-alert" role="alert">{ERROR_MESSAGES[error]}</p>}

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">顾问与客户</h2>
            <p className="section-caption">按顾问分组，未分配的客户排在最后。</p>
          </div>
          <Users size={16} className="muted-icon" aria-hidden="true" />
        </div>

        {users.length === 0 ? (
          <div className="module-empty">
            <p className="empty-title">暂无客户</p>
            <p className="empty-copy">客户开户后即可分配顾问。</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">客户</th>
                  <th scope="col">客户号</th>
                  <th scope="col">当前顾问</th>
                  <th scope="col">分配</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="data-row">
                    <td>
                      <span className="cell-primary">{user.displayName}</span>
                      <span className="cell-muted">{user.email}</span>
                    </td>
                    <td>{user.clientNumber}</td>
                    <td>
                      {user.advisor ? (
                        <Badge variant="positive" size="sm">{user.advisor}</Badge>
                      ) : (
                        <Badge variant="warning" size="sm">{UNASSIGNED}</Badge>
                      )}
                    </td>
                    <td>
                      <form className="admin-freeze" action={assignAdvisorAction}>
                        <input type="hidden" name="userId" value={user.id} />
                        <input
                          name="advisor"
                          type="text"
                          list="advisor-names"
                          maxLength={160}
                          defaultValue={user.advisor ?? ""}
                          placeholder="顾问姓名"
                          aria-label={`${user.clientNumber} 的顾问`}
                        />
                        <button className="row-action" type="submit">保存</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <datalist id="advisor-names">
        {knownNames.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">顾问名录</h2>
            <p className="section-caption">每位顾问名下的客户数量。</p>
          </div>
        </div>
        <ul className="detail-list">
          {advisors.map(([name, list]) => (
            <li key={name}>
              <span>{name}</span>
              <strong>{list.length} 位客户</strong>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}