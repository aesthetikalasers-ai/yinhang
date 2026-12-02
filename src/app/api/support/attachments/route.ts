import { NextResponse } from "next/server";
import { resolveSupportActor } from "@/lib/support/actor";
import { ALLOWED_ATTACHMENT_TYPES, MAX_ATTACHMENT_BYTES, isAllowedAttachmentType } from "@/lib/support/limits";
import { isStorageConfigured, uploadAttachment } from "@/lib/support/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Upload one attachment for a support message.
 *
 * The bytes go to the private storage bucket and only the object path comes
 * back, so a thread stays small and a large image never has to be embedded in a
 * JSON body (which a serverless host rejects above 4.5 MB).
 */
export async function POST(request: Request) {
  const actor = await resolveSupportActor(request);
  if ("error" in actor) return actor.error;

  if (!isStorageConfigured()) {
    return NextResponse.json({ error: "STORAGE_NOT_CONFIGURED" }, { status: 503 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "FILE_REQUIRED" }, { status: 400 });
  }
  if (!isAllowedAttachmentType(file.type)) {
    return NextResponse.json(
      { error: "UNSUPPORTED_TYPE", allowed: ALLOWED_ATTACHMENT_TYPES },
      { status: 415 }
    );
  }
  if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
    return NextResponse.json(
      { error: "FILE_TOO_LARGE", maxBytes: MAX_ATTACHMENT_BYTES },
      { status: 413 }
    );
  }

  try {
    const uploaded = await uploadAttachment({
      clientId: actor.clientId,
      name: file.name || "attachment",
      type: file.type,
      bytes: await file.arrayBuffer()
    });

    return NextResponse.json(
      {
        attachment: {
          id: crypto.randomUUID(),
          name: (file.name || "attachment").slice(0, 120),
          type: file.type,
          size: file.size,
          path: uploaded.path
        }
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[support] attachment upload failed", error);
    return NextResponse.json({ error: "UPLOAD_FAILED" }, { status: 502 });
  }
}
