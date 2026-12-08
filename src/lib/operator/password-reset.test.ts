import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Two ways to restore a client's access: set the password here, or issue a
 * single-use link for the client to set it themselves. These tests pin the parts
 * that matter: no operator no action, a reason is required, the shared password
 * policy is applied, sessions are revoked, and a link is only returned for manual
 * hand-over when mail cannot be sent.
 */

const getOperator = vi.fn();
const findUserById = vi.fn();
const issueAuthToken = vi.fn();
const sendMail = vi.fn();
const mailerConfigured = vi.fn();
const recordAudit = vi.fn();
const setUserPassword = vi.fn();
const revokeSubjectSessions = vi.fn();

vi.mock("./current", () => ({ getOperator: () => getOperator() }));
vi.mock("@/lib/auth/store", () => ({
  findUserById: (id: string) => findUserById(id),
  createUser: vi.fn(),
  listUsers: vi.fn(),
  normalizeEmail: (value: string) => value,
  setEmailVerified: vi.fn(),
  setUserActive: vi.fn(),
  setUserFrozen: vi.fn(),
  setUserPassword: (id: string, hash: string) => setUserPassword(id, hash),
  updateUserProfile: vi.fn()
}));
vi.mock("@/lib/auth/session-store", () => ({
  revokeSubjectSessions: (id: string, type: string) => revokeSubjectSessions(id, type)
}));
vi.mock("@/lib/auth/auth-tokens", () => ({
  issueAuthToken: (input: unknown) => issueAuthToken(input)
}));
vi.mock("@/lib/email/mailer", () => ({
  appUrl: () => {
    if (process.env.TEST_APP_URL_FAILS === "1") throw new Error("APP_URL_NOT_CONFIGURED");
    return "https://portal.example";
  },
  mailerConfigured: () => mailerConfigured(),
  sendMail: (input: unknown) => sendMail(input)
}));
vi.mock("@/lib/audit/store", () => ({ recordAudit: (input: unknown) => recordAudit(input) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const { issueClientPasswordReset, setClientPassword } = await import("./actions");

function form(entries: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  getOperator.mockResolvedValue({ id: "op-1", email: "ops@example.com", displayName: "Ops" });
  findUserById.mockResolvedValue({ id: "user-1", email: "client@example.com" });
  issueAuthToken.mockResolvedValue("tok-123");
  sendMail.mockResolvedValue(undefined);
  recordAudit.mockResolvedValue(undefined);
  mailerConfigured.mockReturnValue(false);
});

describe("issueClientPasswordReset", () => {
  it("refuses without an operator session", async () => {
    getOperator.mockResolvedValue(null);
    const state = await issueClientPasswordReset(null, form({ userId: "user-1", reason: "来电核验" }));
    expect(state?.error).toContain("会话已过期");
    expect(issueAuthToken).not.toHaveBeenCalled();
  });

  it("requires a reason before issuing anything", async () => {
    const state = await issueClientPasswordReset(null, form({ userId: "user-1", reason: "  " }));
    expect(state?.error).toContain("操作原因");
    expect(issueAuthToken).not.toHaveBeenCalled();
  });

  it("refuses an unknown client", async () => {
    findUserById.mockResolvedValue(null);
    const state = await issueClientPasswordReset(null, form({ userId: "user-9", reason: "来电核验" }));
    expect(state?.error).toContain("未找到");
  });

  it("returns the link once when no mailer is configured", async () => {
    const state = await issueClientPasswordReset(null, form({ userId: "user-1", reason: "来电核验" }));
    expect(state?.link).toBe("https://portal.example/reset-password?token=tok-123");
    expect(state?.success).toContain("邮件服务未配置");
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "client.password_reset_issued", targetId: "user-1" })
    );
  });

  it("reports a missing APP_URL instead of throwing", async () => {
    process.env.TEST_APP_URL_FAILS = "1";
    const state = await issueClientPasswordReset(null, form({ userId: "user-1", reason: "来电核验" }));
    delete process.env.TEST_APP_URL_FAILS;
    expect(state?.error).toContain("APP_URL");
    expect(issueAuthToken).not.toHaveBeenCalled();
  });

  it("emails the link and withholds it when mail is configured", async () => {
    mailerConfigured.mockReturnValue(true);
    const state = await issueClientPasswordReset(null, form({ userId: "user-1", reason: "来电核验" }));
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(state?.link).toBeUndefined();
    expect(state?.success).toContain("已发送");
  });
});

/**
 * The direct-set path exists so a verified phone call is enough when mail is not
 * configured. These pin the boundaries: an operator session, a matching
 * confirmation, the shared password policy, and the session revocation that
 * makes the reset meaningful.
 */
describe("setClientPassword", () => {
  const strong = "Zebra-Orchard-92";

  const call = (entries: Record<string, string>) =>
    setClientPassword(
      null,
      form({ userId: "user-1", password: strong, confirm: strong, reason: "来电核验", ...entries })
    );

  it("refuses without an operator session", async () => {
    getOperator.mockResolvedValue(null);
    const state = await call({});
    expect(state?.error).toContain("会话已过期");
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it("rejects a mismatched confirmation", async () => {
    const state = await call({ confirm: `${strong}x` });
    expect(state?.error).toContain("不一致");
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it("requires a reason", async () => {
    const state = await call({ reason: "  " });
    expect(state?.error).toContain("操作原因");
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it("applies the shared password policy", async () => {
    const weak = "short";
    const state = await call({ password: weak, confirm: weak });
    expect(state?.error).toContain("10 个字符");
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it("refuses a password containing the client's identity", async () => {
    findUserById.mockResolvedValue({ id: "user-1", email: "client@example.com", displayName: "Client Name" });
    const leaky = "client-passphrase-1";
    const state = await call({ password: leaky, confirm: leaky });
    expect(state?.error).toContain("邮箱或姓名");
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it("stores a hash, never the plaintext, and revokes every session", async () => {
    const state = await call({});
    expect(setUserPassword).toHaveBeenCalledTimes(1);
    const [, hash] = setUserPassword.mock.calls[0];
    expect(hash).not.toContain(strong);
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(revokeSubjectSessions).toHaveBeenCalledWith("user-1", "client");
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "client.password_set", targetId: "user-1" })
    );
    expect(state?.success).toContain("会话已失效");
  });
});