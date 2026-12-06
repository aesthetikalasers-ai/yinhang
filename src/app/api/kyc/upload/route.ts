import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/user";
import { isDatabaseConfigured } from "@/lib/db";
import {
  ALLOWED_DOCUMENT_TYPES,
  MAX_DOCUMENT_BYTES,
  deleteDocument,
  isAllowedDocumentType,
  saveDocument
} from "@/lib/documents/storage";
import { isKycDocumentType } from "@/lib/kyc/policy";
import { scanDocument } from "@/lib/kyc/scan";
import { addKycDocument } from "@/lib/kyc/store";
import { rateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Upload one KYC document.
 *
 * A route handler (not a server action) so the 8 MB limit is explicit and the
 * bytes never travel through the action serialisation path.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (user.status === "frozen") return NextResponse.json({ error: "ACCOUNT_FROZEN" }, { status: 403 });
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "KYC_REQUIRES_DATABASE" }, { status: 503 });
  }
  if (!(await rateLimit(`kyc-upload:${user.id}`, 10, 60_000)).ok) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }

  const file = form.get("file");
  const type = String(form.get("type") ?? "");

  if (!(file instanceof File)) return NextResponse.json({ error: "FILE_REQUIRED" }, { status: 400 });
  if (!isKycDocumentType(type)) return NextResponse.json({ error: "UNSUPPORTED_TYPE" }, { status: 415 });
  if (!isAllowedDocumentType(file.type)) {
    return NextResponse.json(
      { error: "UNSUPPORTED_TYPE", allowed: ALLOWED_DOCUMENT_TYPES },
      { status: 415 }
    );
  }
  if (file.size <= 0 || file.size > MAX_DOCUMENT_BYTES) {
    return NextResponse.json({ error: "FILE_TOO_LARGE", maxBytes: MAX_DOCUMENT_BYTES }, { status: 413 });
  }

  try {
    const bytes = Buffer.from(await file.arrayBuffer());

    // The signature check runs before anything is written, so a renamed file
    // never reaches storage. A configured scanner adds a malware verdict.
    const scan = await scanDocument(bytes, file.type);
    if (!scan.ok) {
      const status =
        scan.reason === "TYPE_MISMATCH" ? 415 : scan.reason === "INFECTED" ? 422 : 503;
      return NextResponse.json(
        { error: scan.reason, detail: scan.note ?? null },
        { status, headers: { "Cache-Control": "no-store" } }
      );
    }

    const saved = await saveDocument({
      clientId: user.id,
      name: file.name || "document",
      type: file.type,
      bytes
    });

    const document = await addKycDocument({
      clientId: user.id,
      type,
      originalName: file.name || "document",
      mimeType: file.type,
      sizeBytes: file.size,
      storagePath: saved.storagePath,
      checksumSha256: saved.checksumSha256,
      actorName: user.displayName,
      scanStatus: scan.status,
      scanNote: scan.note
    }).catch(async (error: unknown) => {
      // The row is the record of the upload; without it the stored object would
      // be unreachable, so remove it instead of leaking a private file.
      await deleteDocument(saved.storagePath).catch(() => undefined);
      throw error;
    });

    return NextResponse.json({ document }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[kyc] upload failed", error);
    return NextResponse.json({ error: "UPLOAD_FAILED" }, { status: 502 });
  }
}
