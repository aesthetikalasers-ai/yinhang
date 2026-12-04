import { afterEach, describe, expect, it } from "vitest";
import { configuredOversightEmails, isClientVisibleToOperator, isSupportOversight } from "./access";

const agent = { displayName: "林嘉怡" };

afterEach(() => {
  delete process.env.SUPPORT_OVERSIGHT_EMAILS;
  delete process.env.ADMIN_EMAIL;
});

describe("support thread access", () => {
  it("lets a support lead open any client, including an unassigned one", () => {
    expect(isClientVisibleToOperator({ supportAgent: "陈思远" }, agent, true)).toBe(true);
    expect(isClientVisibleToOperator({ supportAgent: null }, agent, true)).toBe(true);
  });

  it("lets an agent open a client assigned to them", () => {
    expect(isClientVisibleToOperator({ supportAgent: "林嘉怡" }, agent, false)).toBe(true);
    expect(isClientVisibleToOperator({ supportAgent: "  林嘉怡  " }, agent, false)).toBe(true);
  });

  it("refuses a client assigned to another agent", () => {
    expect(isClientVisibleToOperator({ supportAgent: "陈思远" }, agent, false)).toBe(false);
  });

  it("refuses an unassigned client to an ordinary agent", () => {
    expect(isClientVisibleToOperator({ supportAgent: null }, agent, false)).toBe(false);
    expect(isClientVisibleToOperator({ supportAgent: "   " }, agent, false)).toBe(false);
  });
});

describe("configured oversight emails", () => {
  it("normalises the comma-separated list", () => {
    process.env.SUPPORT_OVERSIGHT_EMAILS = " Lead@Example.com , ops@example.com ";
    expect(configuredOversightEmails()).toEqual(["lead@example.com", "ops@example.com"]);
  });

  it("is empty when the variable is not set", () => {
    expect(configuredOversightEmails()).toEqual([]);
  });

  it("treats only the listed emails as support leads", async () => {
    process.env.SUPPORT_OVERSIGHT_EMAILS = "lead@example.com";
    expect(await isSupportOversight({ id: "a", email: "Lead@Example.com" })).toBe(true);
    expect(await isSupportOversight({ id: "b", email: "ops@example.com" })).toBe(false);
  });

  it("falls back to ADMIN_EMAIL when no explicit list is configured", async () => {
    process.env.ADMIN_EMAIL = "owner@example.com";
    expect(await isSupportOversight({ id: "a", email: "owner@example.com" })).toBe(true);
    expect(await isSupportOversight({ id: "b", email: "someone@example.com" })).toBe(false);
  });
});

