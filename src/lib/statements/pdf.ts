import { existsSync } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import type { StatementCopy } from "@/lib/i18n/statement-copy";
import type { StatementData } from "./store";

/**
 * Statement PDF.
 *
 * The Noto Sans SC file ships with `@fontsource/noto-sans-sc`, so Chinese,
 * Japanese and Spanish text render without a system font. If the file is absent
 * (a trimmed deployment), the document falls back to Helvetica.
 */

const FONT_CANDIDATES = [
  "node_modules/@fontsource/noto-sans-sc/files/noto-sans-sc-chinese-simplified-400-normal.woff2",
  "node_modules/@fontsource/noto-sans-sc/files/noto-sans-sc-chinese-simplified-400-normal.woff"
];

function resolveFont(): string | null {
  for (const candidate of FONT_CANDIDATES) {
    const absolute = path.join(process.cwd(), candidate);
    if (existsSync(absolute)) return absolute;
  }
  return null;
}

const money = (value: number, currency: string): string =>
  `${currency} ${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export async function renderStatementPdf(
  data: StatementData,
  copy: StatementCopy
): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 50, bufferPages: true });
  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const font = resolveFont();
  if (font) doc.registerFont("body", font);
  const body = font ?? "Helvetica";
  doc.font(body);

  doc.fontSize(18).fillColor("#111").text(copy.pdf.title);
  doc.moveDown(0.4);
  doc.fontSize(9).fillColor("#444");
  doc.text(`${copy.pdf.client}: ${data.clientName} · ${data.clientNumber}`);
  doc.text(`${copy.pdf.period}: ${data.periodStart} – ${data.periodEnd}`);
  doc.text(`${copy.pdf.generated}: ${data.generatedAt.slice(0, 19).replace("T", " ")}`);
  doc.moveDown(0.8);

  doc.fontSize(11).fillColor("#111").text(copy.pdf.summary);
  doc.moveDown(0.3);
  for (const section of data.sections) {
    doc
      .fontSize(9)
      .fillColor("#333")
      .text(
        `${section.currency}   ${copy.pdf.opening} ${money(section.opening, section.currency)}   ` +
          `${copy.pdf.closing} ${money(section.closing, section.currency)}   ` +
          `${copy.pdf.entries} ${section.lines.length}`
      );
  }
  if (data.sections.length === 0) {
    doc.fontSize(9).fillColor("#666").text(copy.noActivity);
  }

  const columns = [
    { key: "date", x: 50, width: 65, align: "left" as const },
    { key: "description", x: 115, width: 190, align: "left" as const },
    { key: "account", x: 305, width: 75, align: "left" as const },
    { key: "amount", x: 380, width: 80, align: "right" as const },
    { key: "balance", x: 460, width: 85, align: "right" as const }
  ];

  for (const section of data.sections) {
    doc.addPage();
    let y = 50;

    const heading = () => {
      doc.fontSize(13).fillColor("#111").text(`${section.currency}`, 50, y);
      y += 20;
    };
    const tableHead = () => {
      doc.fontSize(8).fillColor("#666");
      for (const column of columns) {
        const label = copy.pdf[column.key as keyof StatementCopy["pdf"]];
        doc.text(String(label), column.x, y, { width: column.width, align: column.align });
      }
      y += 13;
      doc.moveTo(50, y - 3).lineTo(545, y - 3).strokeColor("#d8d8d8").stroke();
      y += 5;
    };

    heading();
    tableHead();
    doc.fillColor("#111");

    if (section.lines.length === 0) {
      doc.fontSize(9).fillColor("#777").text(copy.noActivity, 50, y);
      continue;
    }

    for (const line of section.lines) {
      if (y > 760) {
        doc.addPage();
        y = 50;
        tableHead();
      }
      doc.fontSize(9).fillColor("#111");
      doc.text(line.date, 50, y, { width: 65, lineBreak: false });
      doc.text(line.description.slice(0, 90), 115, y, {
        width: 190,
        height: 12,
        ellipsis: true,
        lineBreak: false
      });
      doc.text(line.account, 305, y, { width: 75, lineBreak: false });
      doc.text(money(line.amount, line.currency), 380, y, {
        width: 80,
        align: "right",
        lineBreak: false
      });
      doc.text(money(line.balance, line.currency), 460, y, {
        width: 85,
        align: "right",
        lineBreak: false
      });
      y += 16;
    }

    y += 6;
    doc.fontSize(9).fillColor("#111");
    doc.text(`${copy.pdf.closing}: ${money(section.closing, section.currency)}`, 380, y, {
      width: 165,
      align: "right"
    });
  }

  const range = doc.bufferedPageRange();
  for (let index = 0; index < range.count; index += 1) {
    doc.switchToPage(range.start + index);
    doc
      .fontSize(8)
      .fillColor("#888")
      .text(`${copy.pdf.page} ${index + 1} / ${range.count}`, 50, 780, {
        width: 495,
        align: "right",
        lineBreak: false
      });
  }

  doc.end();
  return finished;
}
