import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { findUserById } from "@/lib/auth/store";
import { getLedger } from "@/lib/ledger/store";
import { listNotices } from "@/lib/notification/store";
import { getClientControls } from "@/lib/client-controls/store";
import { listAudit } from "@/lib/audit/store";
import { getOperator } from "@/lib/operator/current";
import {
  adjustClientBalance,
  freezeClient,
  operatorSignOut,
  resetClientMfa,
  sendNotice,
  unfreezeClient,
  updateClientProfile
} from "@/lib/operator/actions";
import { hasActiveMfa } from "@/lib/mfa/store";
import { isDatabaseConfigured } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { BrandLockup } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { canReview, isDocumentExpired } from "@/lib/kyc/policy";
import { reviewKycAction } from "@/lib/kyc/actions";
import { getKycOverview } from "@/lib/kyc/store";

export const metadata = {
  title: "客户档案",
  robots: { index: false, follow: false }
};

const KYC_LABELS: Record<string, string> = {
  not_started: "尚未开始",
  pending: "审核中",
  verified: "已通过",
  rejected: "未通过"
};

const KYC_STATUS_LABELS: Record<string, string> = {
  NOT_STARTED: "未开始",
  DRAFT: "草稿",
  SUBMITTED: "已提交",
  UNDER_REVIEW: "审核中",
  ADDITIONAL_INFORMATION_REQUIRED: "待补充材料",
  APPROVED: "已通过",
  REJECTED: "已驳回",
  EXPIRED: "已过期"
};

const KYC_DOC_TYPE_LABELS: Record<string, string> = {
  PASSPORT: "护照",
  NATIONAL_ID: "身份证",
  DRIVING_LICENCE: "驾驶证",
  PROOF_OF_ADDRESS: "地址证明",
  SELFIE: "自拍",
  SOURCE_OF_FUNDS: "资金来源",
  OTHER: "其他"
};

const KYC_DOC_STATUS_LABELS: Record<string, string> = {
  UPLOADED: "待审核",
  APPROVED: "已接受",
  REJECTED: "已驳回"
};

const KYC_SCAN_LABELS: Record<string, string> = {
  PENDING: "待扫描",
  CLEAN: "无威胁",
  INFECTED: "发现威胁",
  SKIPPED: "未扫描"
};

const OK_MESSAGES: Record<string, string> = {
  profile: "客户资料已更新。",
  balance: "记账已完成，客户下次请求即可看到。",
  notice: "通知已发送给该客户。",
  kyc: "KYC 审核结果已记录。",
  mfa: "该客户的两步验证已重置。",
  approval: "该笔调账已提交双人复核，等待另一名运营确认。",
};

const ERROR_MESSAGES: Record<string, string> = {
  name: "必须填写客户姓名。",
  email: "该邮箱已被其他客户使用。",
  profile: "资料保存失败。",
  account: "请选择该客户的账户。",
  amount: "请输入大于零的金额。",
  funds: "扣款金额超过可用余额。",
  balance: "记账失败。",
  reference: "审计需要至少三个字符的附言。",
  notice: "通知需要同时填写标题与正文。",
  kyc: "KYC 审核失败，请重试。",
  kycnote: "驳回或要求补充材料时必须填写原因。",
  mfa: "两步验证需要数据库后端。",
  kycstate: "当前状态不可审核；仅“审核中”可以作出决定。",
  kycexpired: "存在已过期的证件，不能通过；请要求客户更新证件或填写新的有效期。",
  kycdate: "有效期格式不正确。",
  approvalwait: "相同的调账已在等待复核，请勿重复提交。"
};

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("zh-CN", { day: "2-digit", month: "short", year: "numeric" });

export default async function AdminClientPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const { id } = await params;
  const user = await findUserById(id);
  if (!user) notFound();

  const { ok, error } = await searchParams;
  const ledger = await getLedger(user.id);
  const notices = await listNotices(user.id);
  const controls = await getClientControls(user.id);
  const mfaActive = isDatabaseConfigured()
    ? await hasActiveMfa(user.id).catch(() => false)
    : false;
  const audit = await listAudit({ targetId: user.id, limit: 12 });
  const kyc = await getKycOverview(user.id).catch(() => null);
  const unread = notices.filter((notice) => !notice.readAt).length;
  const frozen = user.status === "frozen";
  // An account with no entries has never been funded: this is the moment the
  // operator decides what the client sees when they first sign in.
  const unfunded = ledger.accounts.length > 0 && ledger.transactions.length === 0;

  return (
    <main className="admin-shell">
      <header className="admin-bar">
        <div className="admin-auth-brand">
          <BrandLockup caption="运营控制台" height={38} />
        </div>
        <div className="admin-bar-right">
          <Link className="row-action" href="/admin/messages">客服会话</Link>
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

      <Link className="admin-back" href="/admin">
        <ArrowLeft size={14} aria-hidden="true" /> 客户列表
      </Link>

      <div className="admin-client-head">
        <div>
          <div className="eyebrow">客户档案 · {user.clientNumber}</div>
          <h1 className="page-title">{user.displayName}</h1>
          <p className="page-subtitle">
            {user.email} · 开户 {shortDate(user.createdAt)} ·{" "}
            {user.lastLoginAt ? `上次登录 ${shortDate(user.lastLoginAt)}` : "从未登录"}
          </p>
        </div>
        <div className="admin-client-badges">
          <Badge variant={frozen ? "warning" : "positive"} size="sm">
            {frozen ? "已冻结" : "正常"}
          </Badge>
          <Badge variant="default" size="sm">
            KYC {KYC_LABELS[user.kycStatus] ?? user.kycStatus}
          </Badge>
          <Badge variant={user.emailVerifiedAt ? "positive" : "warning"} size="sm">
            邮箱{user.emailVerifiedAt ? "已验证" : "待验证"}
          </Badge>
          <Badge variant={mfaActive ? "positive" : "default"} size="sm">
            两步验证{mfaActive ? "已启用" : "未启用"}
          </Badge>
          {controls.accountsFrozen && <Badge variant="warning" size="sm">账户服务已冻结</Badge>}
          {controls.tradingFrozen && <Badge variant="warning" size="sm">交易功能已冻结</Badge>}
        </div>
      </div>

      {ok && OK_MESSAGES[ok] && <p className="admin-success" role="status">{OK_MESSAGES[ok]}</p>}
      {error && ERROR_MESSAGES[error] && <p className="admin-alert" role="alert">{ERROR_MESSAGES[error]}</p>}

      <div className="admin-client-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">客户资料</h2>
              <p className="section-caption">将展示在客户的门户资料与页头</p>
            </div>
          </div>
          <form className="admin-client-form" action={updateClientProfile}>
            <input type="hidden" name="userId" value={user.id} />
            <div className="admin-form-row">
              <label className="ledger-field">
                <span>姓名</span>
                <input name="displayName" type="text" defaultValue={user.displayName} maxLength={160} required />
              </label>
              <label className="ledger-field">
                <span>电子邮箱</span>
                <input name="email" type="email" defaultValue={user.email} maxLength={320} required />
              </label>
            </div>
            <div className="admin-form-row">
              <label className="ledger-field">
                <span>手机号码</span>
                <input name="mobile" type="tel" defaultValue={user.mobile ?? ""} maxLength={40} placeholder="+65 9123 4567" />
              </label>
              <label className="ledger-field">
                <span>出生日期</span>
                <input name="dateOfBirth" type="text" defaultValue={user.dateOfBirth ?? ""} maxLength={20} placeholder="1984-06-12" />
              </label>
            </div>
            <div className="admin-form-row">
              <label className="ledger-field">
                <span>国籍</span>
                <input name="nationality" type="text" defaultValue={user.nationality ?? ""} maxLength={80} />
              </label>
              <label className="ledger-field">
                <span>居住国家/地区</span>
                <input name="countryOfResidence" type="text" defaultValue={user.countryOfResidence ?? ""} maxLength={80} />
              </label>
            </div>
            <div className="admin-form-row">
              <label className="ledger-field">
                <span>客户顾问</span>
                <input name="advisor" type="text" defaultValue={user.advisor ?? ""} maxLength={160} placeholder="未分配" />
              </label>
              <label className="ledger-field">
                <span>风险承受能力</span>
                <input name="riskProfile" type="text" defaultValue={user.riskProfile ?? ""} maxLength={60} placeholder="Balanced · 4 of 7" />
              </label>
            </div>
            <div className="admin-form-row">
              <label className="ledger-field">
                <span>客户层级</span>
                <select name="segment" defaultValue={controls.segment}>
                  <option value="Private Client">私人银行客户</option>
                  <option value="Premium">优选客户</option>
                  <option value="Private Wealth">私人财富</option>
                  <option value="Family Office">家族办公室</option>
                </select>
              </label>
            </div>
            <div className="admin-form-row">
              <label className="ledger-field admin-check">
                <input name="accountsFrozen" type="checkbox" defaultChecked={controls.accountsFrozen} />
                <span>冻结账户服务（转账与入资）</span>
              </label>
              <label className="ledger-field admin-check">
                <input name="tradingFrozen" type="checkbox" defaultChecked={controls.tradingFrozen} />
                <span>冻结交易（仅限下单）</span>
              </label>
            </div>
            <label className="ledger-field">
              <span>限制原因（客户可见）</span>
              <input
                name="restrictionReason"
                type="text"
                defaultValue={controls.restrictionReason ?? ""}
                maxLength={500}
                placeholder="任一限制启用时必填"
              />
            </label>
            <div className="admin-form-row">
              <label className="ledger-field">
                <span>首选语言</span>
                <select name="preferredLanguage" defaultValue={user.preferredLanguage}>
                  <option value="English">英语</option>
                  <option value="中文（简体）">中文（简体）</option>
                </select>
              </label>
            </div>
            <button className="primary-action" type="submit">保存客户资料</button>
          </form>
        </section>

        <div className="admin-side-stack">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">{unfunded ? "为该账户入资" : "入资与出金"}</h2>
                <p className="section-caption">
                  {unfunded
                    ? "账户已开立但余额为零。客户首次登录时将看到这笔入资。"
                    : "入账记为现金存入，出账记为现金取出；提交后立即生效，无需第二名运营复核。"}
                </p>
              </div>
            </div>
            {ledger.accounts.length === 0 ? (
              <p className="ledger-empty ledger-pad">
                该客户尚无账户，将在注册时自动创建。
              </p>
            ) : (
              <form className="admin-client-form" action={adjustClientBalance}>
                <input type="hidden" name="userId" value={user.id} />
                <label className="ledger-field">
                  <span>账户</span>
                  <select name="accountId" defaultValue={ledger.accounts[0].id}>
                    {ledger.accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name} {account.maskedNumber} · {account.currency} ·{" "}
                        {formatMoney(account.available, account.currency)} available
                      </option>
                    ))}
                  </select>
                </label>
                <div className="admin-form-row">
                  <label className="ledger-field">
                    <span>方向</span>
                    <select name="direction" defaultValue="credit">
                      <option value="credit">贷记（增加资金）</option>
                      <option value="debit">借记（减少资金）</option>
                    </select>
                  </label>
                  <label className="ledger-field">
                    <span>金额</span>
                    <input name="amount" type="number" min="0.01" step="0.01" inputMode="decimal" required placeholder="0.00" />
                  </label>
                </div>
                <label className="ledger-field">
                  <span>附言</span>
                  <input name="reference" type="text" maxLength={200} required minLength={3} placeholder="将展示在客户对账单中" />
                </label>
                <button className="primary-action" type="submit">{unfunded ? "以此笔入资开户" : "记账"}</button>
              </form>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">两步验证</h2>
                <p className="section-caption">
                  {mfaActive ? "客户已绑定身份验证器" : "客户尚未启用两步验证"}
                </p>
              </div>
            </div>
            <form className="admin-client-form" action={resetClientMfa}>
              <input type="hidden" name="userId" value={user.id} />
              <p className="section-caption">
                客户丢失设备时，可在此清除其所有验证器与恢复码；清除后客户仅用密码登录，可自行重新绑定。
              </p>
              <label className="ledger-field">
                <span>重置原因</span>
                <input name="reason" type="text" maxLength={200} required minLength={3} placeholder="例如：已验证来电身份" />
              </label>
              <button className="primary-action danger" type="submit">重置两步验证</button>
            </form>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">发送通知</h2>
                <p className="section-caption">仅对该客户以弹窗展示</p>
              </div>
            </div>
            <form className="admin-client-form" action={sendNotice}>
              <input type="hidden" name="audience" value="one" />
              <input type="hidden" name="userId" value={user.id} />
              <label className="ledger-field">
                <span>标题</span>
                <input name="title" type="text" maxLength={160} required placeholder="需要补充文件" />
              </label>
              <label className="ledger-field">
                <span>级别</span>
                <select name="level" defaultValue="info">
                  <option value="info">通知</option>
                  <option value="warning">提醒</option>
                  <option value="critical">严重</option>
                </select>
              </label>
              <label className="ledger-field">
                <span>正文</span>
                <textarea name="body" rows={3} maxLength={2000} required placeholder="客户需要执行的操作。" />
              </label>
              <button className="primary-action" type="submit">发送通知</button>
            </form>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">访问权限</h2>
                <p className="section-caption">
                  {frozen
                    ? `冻结于 ${user.frozenAt ? shortDate(user.frozenAt) : "记录"}`
                    : "冻结后，客户下一次请求将被拦截"}
                </p>
              </div>
            </div>
            {frozen ? (
              <>
                <p className="ledger-empty ledger-pad">
                  向客户展示的原因：<strong>{user.frozenReason ?? "未记录原因"}</strong>
                </p>
                <form className="admin-client-form" action={unfreezeClient}>
                  <input type="hidden" name="userId" value={user.id} />
                  <button className="primary-action" type="submit">恢复访问</button>
                </form>
              </>
            ) : (
              <form className="admin-client-form" action={freezeClient}>
                <input type="hidden" name="userId" value={user.id} />
                <label className="ledger-field">
                  <span>原因</span>
                  <input name="reason" type="text" maxLength={200} required placeholder="客户可见" />
                </label>
                <button className="primary-action danger" type="submit">冻结账户</button>
              </form>
            )}
          </section>
        </div>
      </div>

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">账户</h2>
            <p className="section-caption">该客户持有 {ledger.accounts.length} 个账户</p>
          </div>
        </div>
        {ledger.accounts.length === 0 ? (
          <div className="module-empty">
            <p className="empty-title">暂无账户</p>
            <p className="empty-copy">客户可在自己的门户中开立账户。</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>账户</th>
                  <th>类型</th>
                  <th>币种</th>
                  <th className="num">账面余额</th>
                  <th className="num">可用余额</th>
                  <th>开户时间</th>
                </tr>
              </thead>
              <tbody>
                {ledger.accounts.map((account) => (
                  <tr key={account.id} className="data-row">
                    <td>
                      <span className="cell-primary">{account.maskedNumber}</span>
                      <span className="cell-muted">{account.name}</span>
                    </td>
                    <td>{account.type}</td>
                    <td>{account.currency}</td>
                    <td className="num strong">{formatMoney(account.balance, account.currency)}</td>
                    <td className="num">{formatMoney(account.available, account.currency)}</td>
                    <td>{account.openedOn}</td>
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
            <h2 className="panel-title">最近流水</h2>
            <p className="section-caption">
              {ledger.transactions.length} 条流水 · {unread} 条未读通知
            </p>
          </div>
        </div>
        {ledger.transactions.length === 0 ? (
          <div className="module-empty">
            <p className="empty-title">暂无流水</p>
            <p className="empty-copy">入资、交易与调账将在此显示。</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>摘要</th>
                  <th>类型</th>
                  <th>账户</th>
                  <th className="num">金额</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                {ledger.transactions.slice(0, 12).map((tx) => (
                  <tr key={tx.id} className="data-row">
                    <td>{tx.date}</td>
                    <td className="strong">{tx.description}</td>
                    <td>{tx.type}</td>
                    <td>{tx.account}</td>
                    <td className={`num strong ${tx.amount >= 0 ? "positive" : ""}`}>
                      {formatMoney(tx.amount, tx.currency)}
                    </td>
                    <td>
                      <Badge
                        variant={tx.status === "Settled" ? "positive" : tx.status === "Pending" ? "warning" : "muted"}
                        size="sm"
                      >
                        {tx.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">身份验证（KYC）</h2>
            <p className="section-caption">
              客户上传的证件与地址证明。仅“审核中”的申请可以作出决定。
            </p>
          </div>
          <Badge variant={kyc?.status === "APPROVED" ? "positive" : "warning"} size="sm">
            {kyc ? KYC_STATUS_LABELS[kyc.status] ?? kyc.status : "不可用"}
          </Badge>
        </div>

        {!kyc ? (
          <p className="ledger-empty ledger-pad">当前部署未启用 KYC 记录。</p>
        ) : (
          <>
            {kyc.documents.length === 0 ? (
              <p className="ledger-empty ledger-pad">客户尚未上传任何文件。</p>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">类型</th>
                      <th scope="col">文件</th>
                      <th scope="col">扫描</th>
                      <th scope="col">有效期</th>
                      <th scope="col">状态</th>
                      <th scope="col">上传时间</th>
                      <th scope="col">查看</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kyc.documents.map((document) => (
                      <tr key={document.id} className="data-row">
                        <td>{KYC_DOC_TYPE_LABELS[document.type] ?? document.type}</td>
                        <td className="cell-muted">{document.originalName}</td>
                        <td
                          className={
                            document.scanStatus === "INFECTED" ? "cell-danger" : "cell-muted"
                          }
                          title={document.scanNote ?? undefined}
                        >
                          {KYC_SCAN_LABELS[document.scanStatus] ?? document.scanStatus}
                        </td>
                        <td>
                          {document.expiresAt ? shortDate(document.expiresAt) : "—"}
                          {isDocumentExpired(document.expiresAt) && (
                            <span className="cell-danger"> · 已过期</span>
                          )}
                        </td>
                        <td>{KYC_DOC_STATUS_LABELS[document.status] ?? document.status}</td>
                        <td>{new Date(document.uploadedAt).toLocaleDateString("zh-CN")}</td>
                        <td>
                          <a
                            className="text-link"
                            href={`/api/kyc/documents/${document.id}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            打开
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {canReview(kyc.status) ? (
              <form className="admin-client-form" action={reviewKycAction}>
                <input type="hidden" name="clientId" value={user.id} />
                <div className="admin-form-row">
                  <label className="ledger-field">
                    <span>决定</span>
                    <select name="decision" defaultValue="APPROVE">
                      <option value="APPROVE">通过</option>
                      <option value="REQUEST_INFO">要求补充材料</option>
                      <option value="REJECT">驳回</option>
                    </select>
                  </label>
                  <label className="ledger-field">
                    <span>备注（驳回或补充材料时必填，客户可见）</span>
                    <input name="note" type="text" maxLength={1000} placeholder="例如：地址证明需为最近三个月" />
                  </label>
                  <label className="ledger-field">
                    <span>证件有效期（可选，留空表示不设置）</span>
                    <input name="expiresAt" type="date" />
                  </label>
                </div>
                <button className="primary-action" type="submit">提交审核结果</button>
              </form>
            ) : (
              <p className="footnote">
                当前状态为“{KYC_STATUS_LABELS[kyc.status] ?? kyc.status}”，无需审核。
              </p>
            )}
          </>
        )}
      </section>

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">运营审计日志</h2>
            <p className="section-caption">记录资料修改、权限限制、余额调整与转账审批。</p>
          </div>
          <span className="panel-note">{audit.length} 条最近记录</span>
        </div>
        {audit.length === 0 ? (
          <div className="module-empty">
            <p className="empty-title">暂无运营操作记录</p>
            <p className="empty-copy">针对该客户的操作将在此显示操作人与时间。</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>操作人</th>
                  <th>动作</th>
                  <th>详情</th>
                </tr>
              </thead>
              <tbody>
                {audit.map((entry) => (
                  <tr key={entry.id} className="data-row">
                    <td>{new Date(entry.createdAt).toLocaleString("zh-CN")}</td>
                    <td>
                      <span className="cell-primary">{entry.actorName}</span>
                      <span className="cell-muted">{entry.actorEmail}</span>
                    </td>
                    <td>{entry.action}</td>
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