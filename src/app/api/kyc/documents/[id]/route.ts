import { promises as fs } from "node:fs";
import { getSessionUser } from "@/lib/auth/user";
import { documentUrl, isLocalDocument, localDocumentPath } from "@/lib/documents/storage";
import { getKycDocument } from "@/lib/kyc/store";
import { getOperator } from "@/lib/operator/current";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Serve one KYC document.
 *
 * Only the owner or an operator may read it. Remote objects are served by
 * redirecting to a short-lived signed URL; local development files are streamed
 * after a path-traversal check.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const operator = await getOperator();
  const user = operator ? null : await getSessionUser();
  if (!operator && !user) return new Response("Unauthorized", { status: 401 });

  const document = await getKycDocument(id);
  if (!document) return new Response("Not found", { status: 404 });
  if (!operator && document.clientId !== user!.id) {
    return new Response("Forbidden", { status: 403 });
  }

  const fileName = document.originalName.replace(/["\r\n]/g, "").slice(0, 120);

  if (isLocalDocument(document.storagePath)) {
    const absolute = localDocumentPath(document.storagePath);
    if (!absolute) return new Response("Not found", { status: 404 });
    try {
      const bytes = await fs.readFile(absolute);
      return new Response(bytes, {
        headers: {
          "Content-Type": document.mimeType,
          "Content-Disposition": `inline; filename="${fileName}"`,
          "Cache-Control": "no-store"
        }
      });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  }

  const url = await documentUrl(document.storagePath);
  if (!url) return new Response("Not found", { status: 404 });
  return Response.redirect(url, 302);
}
