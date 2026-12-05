import { describe, expect, it } from "vitest";
import { translateTransactionDescription } from "./tx-description";

describe("transaction descriptions", () => {
  it("translates standard ledger descriptions into every locale", () => {
    expect(translateTransactionDescription("Rent share", "zh")).toBe("租金分摊");
    expect(translateTransactionDescription("Rent share", "ja")).toBe("家賃の按分");
    expect(translateTransactionDescription("Rent share", "es")).toBe("Cuota de alquiler");
    expect(translateTransactionDescription("Opening deposit", "zh")).toBe("开户入资");
  });

  it("keeps the instrument name while translating the trade prefix", () => {
    expect(translateTransactionDescription("Purchase — Nestlé S.A.", "zh")).toBe("买入 — Nestlé S.A.");
    expect(translateTransactionDescription("Sale — Apple Inc.", "ja")).toBe("売却 — Apple Inc.");
  });

  it("leaves free-text references untouched", () => {
    expect(translateTransactionDescription("Invoice 2026-04 rent", "zh")).toBe("Invoice 2026-04 rent");
  });
});
