import { describe, expect, it } from "vitest";
import { localizeStarterNotice, type Notice } from "./store";

const base: Notice = {
  id: "notice-1",
  ownerId: "client-1",
  title: "Welcome to the private banking portal",
  body: "Your accounts are now available here.",
  level: "info",
  createdBy: null,
  createdAt: "2026-12-06T00:00:00.000Z",
  readAt: null
};

describe("starter notice language", () => {
  it("renders a legacy English starter notice in the reader's language", () => {
    const localized = localizeStarterNotice(base, "zh");
    expect(localized.title).toBe("欢迎使用私人银行门户");
    expect(localized.body).toContain("您的账户");
  });

  it("leaves operator-authored notices untouched", () => {
    const operator = { ...base, createdBy: "operator-1" };
    expect(localizeStarterNotice(operator, "zh")).toEqual(operator);
  });
});