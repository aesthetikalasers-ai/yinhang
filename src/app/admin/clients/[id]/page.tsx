import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { findUserById } from "@/lib/auth/store";
import { listSupportAgents } from "@/lib/support/agents";
import { getLedger } from "@/lib/ledger/store";
import { listNotices } from "@/lib/notification/store";
import { getClientControls } from "@/lib/client-controls/store";
import { listAudit } from "@/lib/audit/store";
import { getOperator } from "@/lib/operator/current";
import {
  adjustClientBalance,
  freezeClient,
  operatorSignOut,
  resendClientVerification,
  resetClientMfa,
  sendNotice,
  unfreezeClient,
  updateClientProfile
} from "@/lib/operator/actions";
import { hasActiveMfa } from "@/lib/mfa/store";
import { mailerConfigured } from "@/lib/email/mailer";
import { ledgerStatusLabel, ledgerTypeLabel } from "@/lib/i18n/ledger-labels";
import { clientFor } from "@/lib/i18n/client-copy";
import { ClientPasswordReset } from "@/components/admin/client-password-reset";
import { isDatabaseConfigured } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { BrandLockup } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { isDocumentExpired } from "@/lib/kyc/policy";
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

/** Ledger display strings the console shows in Chinese. */
const ACCOUNT_TYPE_ZH: Record<string, string> = {
  Current: "活期",
  Investment: "投资",
  Deposit: "定期",
  Credit: "授信"
};

function dateZh(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long", day: "numeric" }).format(parsed);
}

const OK_MESSAGES: Record<string, string> = {
  created: "客户账户已开立。客户可使用初始密码直接登录。",
  profile: "客户资料已更新。",
  balance: "记账已完成，客户下次请求即可看到。",
  notice: "通知已发送给该客户。",
  kyc: "KYC 审核结果已记录。",
  mfa: "该客户的两步验证已重置。",
  verifysent: "验证邮件已重新发送，客户点击链接后即完成验证。",
  verified: "该客户的邮箱此前已验证，无需重发。",
  approval: "该笔调账已提交复核，等待审核确认。"
};

const ERROR_MESSAGES: Record<string, string> = {
  name: "必须填写客户姓名。",
  email: "该邮箱已被其他客户使用。",
  profile: "资料保存失败。",
  account: "请选择该客户的账户。",
  amount: "请输入大于零的金额。",
  funds: "扣款金额超过可用余额。",
  balance: "记账失败。",
  notice: "通知需要同时填写标题与正文。",
  mail: "验证邮件未能发送，请检查邮件服务与 APP_URL 配置后重试。",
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
  searchParams: Promise<{ ok?: string; error?: string; warn?: string }>;
}) {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const { id } = await params;
  const user = await findUserById(id);
  if (!user) notFound();

  const { ok, error, warn } = await searchParams;
  const ledgerCopy = clientFor("zh").transactions;
  const ledger = await getLedger(user.id);
  const notices = await listNotices(user.id);
  const controls = await getClientControls(user.id);
  const mfaActive = isDatabaseConfigured()
    ? await hasActiveMfa(user.id).catch(() => false)
    : false;
  const audit = await listAudit({ targetId: user.id, limit: 12 });
  const kyc = await getKycOverview(user.id).catch(() => null);
  const roster = await listSupportAgents().catch(() => []);
  const supportAgentNames = [
    ...new Set([
      ...roster.map((agent) => agent.name),
      ...(user.supportAgent?.trim() ? [user.supportAgent.trim()] : [])
    ])
  ].sort((a, b) => a.localeCompare(b));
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
          <Link className="row-action" href="/admin/support-agents">专属客服</Link>
          <Link className="row-action" href="/admin/kyc">身份验证</Link>
          <Link className="row-action" href={`/admin/messages?clientId=${user.id}`}>客服会话</Link>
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

      <div className="profile-page">
        <div className="profile-heading">
          <div>
            <h1>客户档案</h1>
            <p className="profile-sub">
              {user.email} · 开户 {shortDate(user.createdAt)} · 客户号 {user.clientNumber}
            </p>
          </div>
          <div className="profile-badges">
          <Badge variant={frozen ? "warning" : "positive"} size="sm">
            {frozen ? "已冻结" : "正常"}
          </Badge>
          <Badge variant="default" size="sm">
            KYC {KYC_LABELS[user.kycStatus] ?? user.kycStatus}
          </Badge>
          <Badge variant={user.emailVerifiedAt ? "positive" : "warning"} size="sm">
            邮箱{user.emailVerifiedAt ? "已验证" : "待验证"}
          </Badge>
          {!user.emailVerifiedAt && (
            <form action={resendClientVerification} className="profile-badge-action">
              <input type="hidden" name="userId" value={user.id} />
              <button className="row-action" type="submit">重发验证邮件</button>
            </form>
          )}
          <Badge variant={mfaActive ? "positive" : "default"} size="sm">
            两步验证{mfaActive ? "已启用" : "未启用"}
          </Badge>
          {controls.accountsFrozen && <Badge variant="warning" size="sm">转账与入资已暂停</Badge>}
          {controls.tradingFrozen && <Badge variant="warning" size="sm">交易下单已暂停</Badge>}
        </div>
      </div>

      {ok && OK_MESSAGES[ok] && <p className="admin-success" role="status">{OK_MESSAGES[ok]}</p>}
      {error && ERROR_MESSAGES[error] && <p className="admin-alert" role="alert">{ERROR_MESSAGES[error]}</p>}
      {warn === "mail" && (
        <p className="admin-alert" role="alert">
          客户已创建，但验证邮件未能发送：请检查邮件服务与 APP_URL 配置，然后用客户档案中的「重发验证邮件」补发。
        </p>
      )}

        <form action={updateClientProfile}>
          <input type="hidden" name="userId" value={user.id} />

          <section className="profile-card">
            <div className="profile-card-head">
              <h2>客户资料</h2>
              <span className="profile-card-note">将展示在客户门户</span>
            </div>
            <div className="profile-card-body">
              <div className="profile-fields">
                <label className="profile-field">
                  <span className="profile-label">姓名</span>
                  <input name="displayName" type="text" defaultValue={user.displayName} maxLength={160} required />
                </label>
                <label className="profile-field">
                  <span className="profile-label">电子邮箱</span>
                  <input name="email" type="email" defaultValue={user.email} maxLength={320} required />
                </label>
                <label className="profile-field">
                  <span className="profile-label">手机号码</span>
                  <input name="mobile" type="tel" defaultValue={user.mobile ?? ""} maxLength={40} placeholder="未提供" />
                </label>
                <label className="profile-field">
                  <span className="profile-label">出生日期</span>
                  <input name="dateOfBirth" type="text" defaultValue={user.dateOfBirth ?? ""} maxLength={20} placeholder="YYYY-MM-DD" />
                </label>
                <label className="profile-field">
                  <span className="profile-label">国籍</span>
                  <input name="nationality" type="text" defaultValue={user.nationality ?? ""} maxLength={80} placeholder="未提供" />
                </label>
                <label className="profile-field">
                  <span className="profile-label">居住国家 / 地区</span>
                  <input name="countryOfResidence" type="text" defaultValue={user.countryOfResidence ?? ""} maxLength={80} placeholder="未提供" />
                </label>
                <label className="profile-field">
                  <span className="profile-label">专属客服</span>
                  <select name="supportAgent" defaultValue={user.supportAgent ?? ""}>
                    <option value="">未分配</option>
                    {supportAgentNames.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </label>
                <label className="profile-field">
                  <span className="profile-label">风险承受能力</span>
                  <input name="riskProfile" type="text" defaultValue={user.riskProfile ?? ""} maxLength={60} placeholder="未评估" />
                </label>
                <label className="profile-field">
                  <span className="profile-label">客户层级</span>
                  <select name="segment" defaultValue={controls.segment}>
                    <option value="Private Client">私人银行客户</option>
                    <option value="Premium">优选客户</option>
                    <option value="Private Wealth">私人财富</option>
                    <option value="Family Office">家族办公室</option>
                  </select>
                </label>
                <label className="profile-field">
                  <span className="profile-label">首选语言</span>
                  <select name="preferredLanguage" defaultValue={user.preferredLanguage}>
                    <option value="English">英语</option>
                    <option value="中文（简体）">中文（简体）</option>
                    <option value="日本語">日语</option>
                    <option value="Español">西班牙语</option>
                  </select>
                </label>
              </div>
            </div>
            <div className="profile-actions">
              <button className="primary-action" type="submit">保存客户资料</button>
            </div>
          </section>

          <section className="profile-card profile-card-warning">
            <div className="profile-card-head">
              <h2>访问与限制</h2>
              <span className="profile-card-note">
                {controls.accountsFrozen || controls.tradingFrozen
                  ? "有暂停项生效 · 客户仍可登录"
                  : "无暂停"}
              </span>
            </div>
            <div className="profile-card-body">
              {/* Pausing and freezing are different powers; operators mixed them up
                  when both cards used the word 冻结. */}
              <p className="profile-card-intro">
                暂停只拦截对应操作，客户仍能登录并查看账户与报表；要让客户完全无法进入门户，请使用下方的「冻结账户」。
              </p>
              <div className="profile-fields">
                <label className="profile-field">
                  <span className="profile-label">暂停转账与入资</span>
                  <span className="admin-check">
                    <input name="accountsFrozen" type="checkbox" defaultChecked={controls.accountsFrozen} />
                    <span>已启用</span>
                  </span>
                </label>
                <label className="profile-field">
                  <span className="profile-label">暂停交易下单</span>
                  <span className="admin-check">
                    <input name="tradingFrozen" type="checkbox" defaultChecked={controls.tradingFrozen} />
                    <span>已启用</span>
                  </span>
                </label>
                <label className="profile-field">
                  <span className="profile-label">限制原因（客户可见）</span>
                  <input
                    name="restrictionReason"
                    type="text"
                    defaultValue={controls.restrictionReason ?? ""}
                    maxLength={500}
                    placeholder="任一限制启用时填写"
                  />
                </label>
              </div>
            </div>
            <div className="profile-actions">
              <button className="primary-action" type="submit">保存访问设置</button>
            </div>
          </section>
        </form>

        <section className="profile-card">
          <div className="profile-card-head">
            <h2>账户信息</h2>
            <span className="profile-card-note">{ledger.accounts.length} 个账户</span>
          </div>
          {ledger.accounts.length === 0 ? (
            <p className="ledger-empty ledger-pad">该客户尚无账户，将在注册时自动创建。</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>账号</th>
                    <th>账户类型</th>
                    <th>币种</th>
                    <th className="num">账面余额</th>
                    <th className="num">可用资金</th>
                    <th>开户时间</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.accounts.map((account) => (
                    <tr key={account.id} className="data-row">
                      <td className="strong">{account.maskedNumber}</td>
                      <td>{ACCOUNT_TYPE_ZH[account.name] ?? account.name}</td>
                      <td>{account.currency}</td>
                      <td className="num strong">{formatMoney(account.balance, account.currency)}</td>
                      <td className="num">{formatMoney(account.available, account.currency)}</td>
                      <td>{dateZh(account.openedOn)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="admin-client-grid">
          <section className="profile-card">
            <div className="profile-card-head">
              <h2>{unfunded ? "为该账户入资" : "入资与出金"}</h2>
              <span className="profile-card-note">提交后立即生效</span>
            </div>
            <div className="profile-card-body">
              {ledger.accounts.length === 0 ? (
                <p className="ledger-empty ledger-pad">该客户尚无账户，将在注册时自动创建。</p>
              ) : (
                <form action={adjustClientBalance}>
                  <input type="hidden" name="userId" value={user.id} />
                  <div className="profile-fields">
                    <label className="profile-field">
                      <span className="profile-label">账户</span>
                      <select name="accountId" defaultValue={ledger.accounts[0].id}>
                        {ledger.accounts.map((account) => (
                          <option key={account.id} value={account.id}>
                            {ACCOUNT_TYPE_ZH[account.name] ?? account.name} {account.maskedNumber} · {account.currency} ·{" "}
                            {formatMoney(account.available, account.currency)} 可用
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="profile-field">
                      <span className="profile-label">方向</span>
                      <select name="direction" defaultValue="credit">
                        <option value="credit">贷记（增加资金）</option>
                        <option value="debit">借记（减少资金）</option>
                      </select>
                    </label>
                    <label className="profile-field">
                      <span className="profile-label">金额</span>
                      <input name="amount" type="number" min="0.01" step="0.01" inputMode="decimal" required placeholder="0.00" />
                    </label>
                    <label className="profile-field">
                      <span className="profile-label">附言（可选）</span>
                      <input name="reference" type="text" maxLength={200} placeholder="将展示在客户对账单中" />
                    </label>
                  </div>
                  <div className="profile-actions">
                    <button className="primary-action" type="submit">{unfunded ? "以此笔入资开户" : "记账"}</button>
                  </div>
                </form>
              )}
            </div>
          </section>

          <section className="profile-card">
            <div className="profile-card-head">
              <h2>登录密码</h2>
              <span className="profile-card-note">仅可重置，不可查看</span>
            </div>
            <ClientPasswordReset
              userId={user.id}
              email={user.email}
              mailConfigured={mailerConfigured()}
            />
          </section>

          <section className="profile-card">
            <div className="profile-card-head">
              <h2>两步验证</h2>
              <span className="profile-card-note">{mfaActive ? "已绑定" : "未启用"}</span>
            </div>
            <div className="profile-card-body">
              <p className="caption" style={{ marginTop: 0 }}>
                客户丢失设备时，可在此清除其所有验证器与恢复码；清除后客户仅用密码登录。
              </p>
              <form action={resetClientMfa}>
                <input type="hidden" name="userId" value={user.id} />
                <div className="profile-fields">
                  <label className="profile-field">
                    <span className="profile-label">重置原因</span>
                    <input name="reason" type="text" maxLength={200} required minLength={3} placeholder="例如：已验证来电身份" />
                  </label>
                </div>
                <div className="profile-actions">
                  <button className="primary-action danger" type="submit">重置两步验证</button>
                </div>
              </form>
            </div>
          </section>

          <section className="profile-card">
            <div className="profile-card-head">
              <h2>发送通知</h2>
              <span className="profile-card-note">仅对该客户以弹窗展示</span>
            </div>
            <div className="profile-card-body">
              <form action={sendNotice}>
                <input type="hidden" name="audience" value="one" />
                <input type="hidden" name="userId" value={user.id} />
                <div className="profile-fields">
                  <label className="profile-field">
                    <span className="profile-label">标题</span>
                    <input name="title" type="text" maxLength={160} required placeholder="需要补充文件" />
                  </label>
                  <label className="profile-field">
                    <span className="profile-label">级别</span>
                    <select name="level" defaultValue="info">
                      <option value="info">通知</option>
                      <option value="warning">提醒</option>
                      <option value="critical">严重</option>
                    </select>
                  </label>
                  <label className="profile-field">
                    <span className="profile-label">正文</span>
                    <textarea name="body" rows={3} maxLength={2000} required placeholder="客户需要执行的操作。" />
                  </label>
                </div>
                <div className="profile-actions">
                  <button className="primary-action" type="submit">发送通知</button>
                </div>
              </form>
            </div>
          </section>

          <section className="profile-card profile-card-danger">
            <div className="profile-card-head">
              <h2>冻结账户</h2>
              <span className="profile-card-note">
                {frozen ? "当前已冻结" : "冻结后，客户下一次请求将被拦截"}
              </span>
            </div>
            <div className="profile-card-body">
              {frozen ? (
                <>
                  <p className="caption" style={{ marginTop: 0 }}>
                    向客户展示的原因：<strong>{user.frozenReason ?? "未记录原因"}</strong>
                  </p>
                  <form action={unfreezeClient}>
                    <input type="hidden" name="userId" value={user.id} />
                    <div className="profile-actions">
                      <button className="primary-action" type="submit">恢复访问</button>
                    </div>
                  </form>
                </>
              ) : (
                <form action={freezeClient}>
                  <input type="hidden" name="userId" value={user.id} />
                  <div className="profile-fields">
                    <label className="profile-field">
                      <span className="profile-label">冻结原因（客户可见）</span>
                      <input name="reason" type="text" maxLength={200} required placeholder="将展示给客户" />
                    </label>
                  </div>
                  <div className="profile-actions">
                    <button className="primary-action danger" type="submit">冻结账户</button>
                  </div>
                </form>
              )}
            </div>
          </section>
        </div>

        <section className="profile-card">
          <div className="profile-card-head">
            <h2>最近流水</h2>
            <span className="profile-card-note">
              {ledger.transactions.length} 条流水 · {unread} 条未读通知
            </span>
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
                      <td>{dateZh(tx.date)}</td>
                      <td className="strong">{tx.description}</td>
                      <td>{ledgerTypeLabel(tx.type, ledgerCopy)}</td>
                      <td>{tx.account}</td>
                      <td className={`num strong ${tx.amount >= 0 ? "positive" : ""}`}>
                        {formatMoney(tx.amount, tx.currency)}
                      </td>
                      <td>
                        <Badge
                          variant={tx.status === "Settled" ? "positive" : tx.status === "Pending" ? "warning" : "muted"}
                          size="sm"
                        >
                          {ledgerStatusLabel(tx.status, ledgerCopy)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="profile-card" id="kyc">
          <div className="profile-card-head">
            <h2>身份验证（KYC）</h2>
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
          </>
        )}
      </section>

        <section className="profile-card">
          <div className="profile-card-head">
            <h2>运营审计日志</h2>
            <span className="profile-card-note">{audit.length} 条最近记录</span>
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
      </div>
    </main>
  );
}