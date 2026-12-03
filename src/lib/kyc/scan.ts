import net from "node:net";

/**
 * Upload-time document checks.
 *
 * The declared MIME type is only a hint: the file signature must agree with it,
 * otherwise a renamed executable would pass as a PDF. A configured ClamAV daemon
 * adds a malware scan; when none is configured the deployment records SKIPPED
 * (or refuses the upload entirely with KYC_REQUIRE_SCAN=1).
 */

export type DocumentScanStatus = "CLEAN" | "INFECTED" | "SKIPPED";

export type ScanOutcome =
  | { ok: true; status: DocumentScanStatus; note: string | null }
  | { ok: false; reason: "TYPE_MISMATCH" | "INFECTED" | "SCAN_UNAVAILABLE" | "SCAN_FAILED"; note?: string };

const SIGNATURES: Array<{ mime: string; bytes: number[]; offset?: number }> = [
  { mime: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { mime: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
  { mime: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  // RIFF....WEBP
  { mime: "image/webp", bytes: [0x52, 0x49, 0x46, 0x46], offset: 0 }
];

/** MIME type implied by the first bytes, or null when nothing matches. */
export function detectFileType(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;

  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  for (const signature of SIGNATURES) {
    if (signature.mime === "image/webp") continue;
    if (signature.bytes.every((value, index) => bytes[index] === value)) {
      return signature.mime;
    }
  }
  return null;
}

export function matchesDeclaredType(bytes: Uint8Array, declared: string): boolean {
  return detectFileType(bytes) === declared;
}

function clamavConfigured(): boolean {
  return Boolean(process.env.CLAMAV_HOST);
}

/** INSTREAM scan over a TCP socket; resolves with ClamAV's verdict line. */
function scanWithClamAv(bytes: Uint8Array): Promise<{ infected: boolean; note: string }> {
  return new Promise((resolve, reject) => {
    const host = process.env.CLAMAV_HOST as string;
    const port = Number(process.env.CLAMAV_PORT ?? 3310) || 3310;
    const socket = net.createConnection({ host, port });
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("CLAMAV_TIMEOUT"));
    }, 10_000);

    const finish = () => {
      clearTimeout(timer);
      const response = Buffer.concat(chunks).toString("utf8").trim();
      if (/FOUND$/.test(response)) resolve({ infected: true, note: response.slice(0, 300) });
      else if (/\bOK$/.test(response)) resolve({ infected: false, note: "clamav: OK" });
      else reject(new Error(`CLAMAV_UNEXPECTED: ${response.slice(0, 120)}`));
    };

    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      const view = Buffer.from(bytes);
      const size = Buffer.alloc(4);
      for (let offset = 0; offset < view.length; offset += 64 * 1024) {
        const chunk = view.subarray(offset, Math.min(offset + 64 * 1024, view.length));
        size.writeUInt32BE(chunk.length, 0);
        socket.write(size);
        socket.write(chunk);
      }
      size.writeUInt32BE(0, 0);
      socket.write(size);
    });
    socket.on("data", (chunk) => chunks.push(chunk));
    socket.on("end", finish);
    socket.on("close", () => {
      if (chunks.length > 0) finish();
    });
    socket.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

export async function scanDocument(
  bytes: Uint8Array,
  declaredType: string
): Promise<ScanOutcome> {
  if (!matchesDeclaredType(bytes, declaredType)) {
    return { ok: false, reason: "TYPE_MISMATCH", note: "file signature does not match its type" };
  }

  if (!clamavConfigured()) {
    if (process.env.KYC_REQUIRE_SCAN === "1") {
      return { ok: false, reason: "SCAN_UNAVAILABLE", note: "malware scanning is required" };
    }
    return { ok: true, status: "SKIPPED", note: "no scanner configured" };
  }

  try {
    const verdict = await scanWithClamAv(bytes);
    if (verdict.infected) {
      return { ok: false, reason: "INFECTED", note: verdict.note };
    }
    return { ok: true, status: "CLEAN", note: verdict.note };
  } catch (error) {
    console.error("[kyc] malware scan failed", error);
    return { ok: false, reason: "SCAN_FAILED", note: "scanner unavailable" };
  }
}
