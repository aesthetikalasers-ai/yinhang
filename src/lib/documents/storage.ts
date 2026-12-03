/**
 * KYC document storage.
 *
 * Bytes go to a private Supabase Storage bucket when it is configured; in local
 * development they fall back to `.data/kyc/` so the flow works without cloud
 * credentials. The database stores only the path, and every read goes through
 * an authenticated route that checks ownership first.
 */

import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getDataDir } from "@/lib/storage/data-dir";
import { storageConfig } from "@/lib/support/storage";

const BUCKET = "client-documents";
const SIGNED_URL_TTL_SECONDS = 10 * 60;
const LOCAL_PREFIX = "local:";

export const MAX_DOCUMENT_BYTES = 8 * 1024 * 1024;

export const ALLOWED_DOCUMENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp"
] as const;

export function isAllowedDocumentType(type: string): boolean {
  return (ALLOWED_DOCUMENT_TYPES as readonly string[]).includes(type);
}

export function documentsUseRemoteStorage(): boolean {
  return storageConfig() !== null;
}

function safeName(name: string): string {
  return name
    .normalize("NFKC")
    .replace(/[^\w.\-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(-120);
}

function localRoot(): string {
  return path.join(getDataDir(), "kyc");
}

export type SavedDocument = { storagePath: string; checksumSha256: string };

export async function saveDocument(input: {
  clientId: string;
  name: string;
  type: string;
  bytes: ArrayBuffer | Uint8Array;
}): Promise<SavedDocument> {
  const bytes = Buffer.from(new Uint8Array(input.bytes));
  const checksumSha256 = createHash("sha256").update(bytes).digest("hex");
  const fileName = `${randomUUID()}-${safeName(input.name || "document")}`;
  const config = storageConfig();

  if (config) {
    await ensureBucket(config);
    const storagePath = `${input.clientId}/${fileName}`;
    const response = await fetch(`${config.url}/storage/v1/object/${BUCKET}/${encodeURI(storagePath)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.key}`,
        apikey: config.key,
        "Content-Type": input.type,
        "x-upsert": "false"
      },
      body: bytes
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`UPLOAD_${response.status}: ${detail.slice(0, 200)}`);
    }
    return { storagePath, checksumSha256 };
  }

  const relative = `${input.clientId}/${fileName}`;
  const absolute = path.join(localRoot(), relative);
  await fs.mkdir(path.dirname(absolute), { recursive: true });
  await fs.writeFile(absolute, bytes);
  return { storagePath: `${LOCAL_PREFIX}${relative}`, checksumSha256 };
}

export function isLocalDocument(storagePath: string): boolean {
  return storagePath.startsWith(LOCAL_PREFIX);
}

/** Resolve a local path without letting `..` escape the data directory. */
export function localDocumentPath(storagePath: string): string | null {
  if (!isLocalDocument(storagePath)) return null;
  const relative = storagePath.slice(LOCAL_PREFIX.length);
  const root = path.resolve(localRoot());
  const absolute = path.resolve(root, relative);
  if (!absolute.startsWith(root + path.sep)) return null;
  return absolute;
}

export async function deleteDocument(storagePath: string): Promise<void> {
  if (isLocalDocument(storagePath)) {
    const absolute = localDocumentPath(storagePath);
    if (absolute) await fs.rm(absolute, { force: true });
    return;
  }

  const config = storageConfig();
  if (!config) return;

  const response = await fetch(`${config.url}/storage/v1/object/${BUCKET}/${encodeURI(storagePath)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${config.key}`, apikey: config.key }
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`DELETE_${response.status}`);
  }
}

export async function documentUrl(storagePath: string): Promise<string | null> {
  if (isLocalDocument(storagePath)) return null;
  const config = storageConfig();
  if (!config) return null;

  const response = await fetch(
    `${config.url}/storage/v1/object/sign/${BUCKET}/${encodeURI(storagePath)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.key}`,
        apikey: config.key,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ expiresIn: SIGNED_URL_TTL_SECONDS })
    }
  ).catch(() => null);

  if (!response || !response.ok) return null;
  const payload = (await response.json().catch(() => null)) as { signedURL?: string } | null;
  return payload?.signedURL ? `${config.url}/storage/v1${payload.signedURL}` : null;
}

let bucketReady: Promise<void> | null = null;

function ensureBucket(config: { url: string; key: string }): Promise<void> {
  if (!bucketReady) {
    bucketReady = fetch(`${config.url}/storage/v1/bucket`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.key}`,
        apikey: config.key,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false })
    })
      .then(async (response) => {
        if (response.ok || response.status === 400 || response.status === 409) return;
        const detail = await response.text();
        throw new Error(`BUCKET_${response.status}: ${detail.slice(0, 200)}`);
      })
      .catch((error: unknown) => {
        bucketReady = null;
        throw error;
      });
  }
  return bucketReady;
}
