/**
 * Attachment storage on Supabase Storage.
 *
 * Message files travel through this module instead of living inside the thread
 * document: a 5 MB image becomes ~7 MB of base64 in JSON, which also exceeds the
 * request limit of a serverless function. The bucket is private; readers receive
 * a short-lived signed URL generated when the thread is loaded.
 *
 * Configuration, in order of preference:
 *   SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL, else derived from the DATABASE_URL
 *   project reference (`postgres.<ref>:...@...pooler.supabase.com`).
 *   SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) for the upload itself.
 *
 * When neither is present the caller keeps the old inline behaviour, so local
 * development works without a Supabase project.
 */

const BUCKET = "support-attachments";
const SIGNED_URL_TTL_SECONDS = 60 * 60;

export type StorageConfig = { url: string; key: string };

function projectRefFromDatabaseUrl(): string | null {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const match = databaseUrl.match(/postgres\.([a-z0-9]+):[^@]*@/i);
  return match?.[1] ?? null;
}

export function storageConfig(): StorageConfig | null {
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!key) return null;

  const explicit = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const ref = projectRefFromDatabaseUrl();
  const url = (explicit || (ref ? `https://${ref}.supabase.co` : "")).replace(/\/$/, "");
  if (!url) return null;

  return { url, key };
}

export function isStorageConfigured(): boolean {
  return storageConfig() !== null;
}

function authHeaders(config: StorageConfig, extra: Record<string, string> = {}): HeadersInit {
  return {
    Authorization: `Bearer ${config.key}`,
    apikey: config.key,
    ...extra
  };
}

let bucketReady: Promise<void> | null = null;

/** Create the private bucket once per instance; tolerate it already existing. */
export function ensureBucket(): Promise<void> {
  const config = storageConfig();
  if (!config) return Promise.resolve();
  if (!bucketReady) {
    bucketReady = fetch(`${config.url}/storage/v1/bucket`, {
      method: "POST",
      headers: authHeaders(config, { "Content-Type": "application/json" }),
      body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false })
    })
      .then(async (response) => {
        if (response.ok) return;
        const detail = await response.text();
        // 400/409 means the bucket is already there, which is the normal path.
        if (response.status === 400 || response.status === 409) return;
        throw new Error(`BUCKET_${response.status}: ${detail.slice(0, 200)}`);
      })
      .catch((error: unknown) => {
        bucketReady = null;
        throw error;
      });
  }
  return bucketReady;
}

function safeName(name: string): string {
  return name
    .normalize("NFKC")
    .replace(/[^\w.\-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(-80);
}

export type UploadedAttachment = { path: string };

/**
 * Upload one file and return the object path. The path is scoped by client so a
 * thread can only ever reference its own objects.
 */
export async function uploadAttachment(input: {
  clientId: string;
  name: string;
  type: string;
  bytes: ArrayBuffer;
}): Promise<UploadedAttachment> {
  const config = storageConfig();
  if (!config) throw new Error("STORAGE_NOT_CONFIGURED");
  await ensureBucket();

  const path = `${input.clientId}/${crypto.randomUUID()}-${safeName(input.name)}`;
  const response = await fetch(`${config.url}/storage/v1/object/${BUCKET}/${encodeURI(path)}`, {
    method: "POST",
    headers: authHeaders(config, { "Content-Type": input.type, "x-upsert": "false" }),
    body: input.bytes
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`UPLOAD_${response.status}: ${detail.slice(0, 200)}`);
  }
  return { path };
}

/** Short-lived download URL for one object, or null when it cannot be signed. */
export async function signAttachment(path: string): Promise<string | null> {
  const config = storageConfig();
  if (!config || !path) return null;

  try {
    const response = await fetch(`${config.url}/storage/v1/object/sign/${BUCKET}/${encodeURI(path)}`, {
      method: "POST",
      headers: authHeaders(config, { "Content-Type": "application/json" }),
      body: JSON.stringify({ expiresIn: SIGNED_URL_TTL_SECONDS })
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { signedURL?: string };
    if (!payload.signedURL) return null;
    return `${config.url}/storage/v1${payload.signedURL}`;
  } catch {
    return null;
  }
}

export async function deleteAttachment(path: string): Promise<void> {
  const config = storageConfig();
  if (!config) return;
  await fetch(`${config.url}/storage/v1/object/${BUCKET}/${encodeURI(path)}`, {
    method: "DELETE",
    headers: authHeaders(config)
  }).catch(() => undefined);
}
