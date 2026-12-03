import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Authenticated encryption for stored secrets (TOTP seeds).
 *
 * AES-256-GCM with a key derived from `AUTH_SECRET`. The ciphertext is
 * versioned so the format can be rotated later. GCM's tag means a modified
 * record fails to decrypt instead of yielding a wrong secret.
 */

const VERSION = "v1";

function key(): Buffer {
  const secret = process.env.AUTH_SECRET ?? "";
  if (secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET must be at least 32 characters to store MFA secrets");
    }
    return createHash("sha256").update("development-only-mfa-key-do-not-use").digest();
  }
  // Domain-separated: the same AUTH_SECRET signs cookies, but this key is used
  // for encryption only.
  return createHash("sha256").update(`${secret}:mfa-secret`).digest();
}

export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function decryptSecret(payload: string): string {
  const [version, ivPart, tagPart, dataPart] = payload.split(".");
  if (version !== VERSION || !ivPart || !tagPart || !dataPart) {
    throw new Error("MFA_SECRET_INVALID");
  }

  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataPart, "base64url")),
    decipher.final()
  ]);
  return decrypted.toString("utf8");
}
