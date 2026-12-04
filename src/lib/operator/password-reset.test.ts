import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The desk issues reset links; it never sees or sets a password. These tests pin
 * the parts that matter: no operator no action, a reason is required, and the
 * link is only returned for manual hand-over when mail cannot be sent.
 */

const getOperator = vi.fn();
const findUserById = vi.fn();
const issueAuthToken = vi.fn();
const sendMail = vi.fn();
const mailerConfigured = vi.fn();
const recordAudit = vi.fn();

vi.mock("./current", () => ({ getOperator: () => getOperator() }));
vi.mock("@/lib/auth/store", () => ({
  findUserById: (id: string) => findUserById(id),
  createUser: vi.fn(),
  listUsers: vi.fn(),
  normalizeEmail: (value: string) => value,
  setEmailVerified: vi.fn(),
  setUserActive: vi.fn(),
  setUserFrozen: vi.fn(),
  updateUserProfile: vi.fn()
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

const { issueClientPasswordReset } = await import("./actions");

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