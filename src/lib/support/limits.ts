/**
 * Attachment rules shared by the browser (pre-flight check before upload) and
 * the server (authoritative validation). Kept dependency-free so a client
 * component can import it without pulling in `node:fs`.
 */

export const MAX_ATTACHMENTS = 3;
/**
 * 4 MB, not 5: the file passes through a serverless function on its way to
 * storage, and those cap the request body at 4.5 MB.
 */
export const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

export const ALLOWED_ATTACHMENT_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf"
] as const;

export type AllowedAttachmentType = (typeof ALLOWED_ATTACHMENT_TYPES)[number];

export function isAllowedAttachmentType(type: string): boolean {
  return (ALLOWED_ATTACHMENT_TYPES as readonly string[]).includes(type);
}

/** Human-readable size, used in the composer hint and error messages. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
