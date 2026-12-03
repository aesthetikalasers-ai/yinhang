import { promises as fs } from "node:fs";
import { getSessionUser } from "@/lib/auth/user";
import { documentUrl, isLocalDocument, localDocumentPath } from "@/lib/documents/storage";
import { getOperator } from "@/lib/operator/current";
import { findStatement } from "@/lib/statements/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Serve a generated statement to its owner or an operator. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const operator = await getOperator();
  const user = operator ? null : await getSessionUser();
  if (!operator && !user) return new Response("Unauthorized", { status: 401 });

  const statement = user ? await findStatement(user.id, id) : await findStatementById(id);
  if (!statement) return new Response("Not found", { status: 404 });

  const fileName = `statement-${statement.periodStart.toISOString().slice(0, 7)}.pdf`;

  if (isLocalDocument(statement.storagePath)) {
    const absolute = localDocumentPath(statement.storagePath);
    if (!absolute) return new Response("Not found", { status: 404 });
    try {
      const bytes = await fs.readFile(absolute);
      return new Response(bytes, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${fileName}"`,
          "Cache-Control": "no-store"
        }
      });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  }

  const url = await documentUrl(statement.storagePath);
  if (!url) return new Response("Not found", { status: 404 });
  return Response.redirect(url, 302);
}

async function findStatementById(id: string) {
  const { prisma } = await import("@/lib/db");
  return prisma.appStatement.findUnique({ where: { id } });
}