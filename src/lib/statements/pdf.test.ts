import { describe, expect, it } from "vitest";
import { statementCopyFor } from "@/lib/i18n/statement-copy";
import { renderStatementPdf } from "./pdf";
import type { StatementData } from "./store";

const data: StatementData = {
  clientName: "Test Client",
  clientNumber: "PB-2026-1879",
  periodStart: "2026-11-01",
  periodEnd: "2026-11-30",
  entryCount: 2,
  generatedAt: "2026-12-01T08:00:00.000Z",
  sections: [
    {
      currency: "USD",
      opening: 1000,
      closing: 750,
      lines: [
        {
          date: "2026-11-05",
          description: "Transfer to PB-2026-0002",
          account: "MHZB-2841-6707",
          amount: -250,
          balance: 750,
          currency: "USD"
        },
        {
          date: "2026-11-20",
          description: "账户对账单测试",
          account: "MHZB-2841-6707",
          amount: 0.5,
          balance: 750.5,
          currency: "USD"
        }
      ]
    }
  ]
};

describe("renderStatementPdf", () => {
  it("renders a real PDF, including non-Latin descriptions", async () => {
    const buffer = await renderStatementPdf(data, statementCopyFor("en"));
    expect(buffer.subarray(0, 4).toString()).toBe("%PDF");
    expect(buffer.length).toBeGreaterThan(1000);
  }, 30_000);
});
