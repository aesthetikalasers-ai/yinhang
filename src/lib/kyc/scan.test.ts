import { afterEach, describe, expect, it, vi } from "vitest";
import { detectFileType, matchesDeclaredType, scanDocument } from "./scan";

const bytesOf = (values: number[], length = 16): Uint8Array => {
  const buffer = new Uint8Array(Math.max(length, values.length));
  buffer.set(values);
  return buffer;
};

const PDF = new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n");
const PNG = bytesOf([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = bytesOf([0xff, 0xd8, 0xff, 0xe0]);
const WEBP = bytesOf([0x52, 0x49, 0x46, 0x46, 0x10, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("detectFileType", () => {
  it("recognises the allowed document formats", () => {
    expect(detectFileType(PDF)).toBe("application/pdf");
    expect(detectFileType(PNG)).toBe("image/png");
    expect(detectFileType(JPEG)).toBe("image/jpeg");
    expect(detectFileType(WEBP)).toBe("image/webp");
  });

  it("rejects short or unknown payloads", () => {
    expect(detectFileType(new Uint8Array([0x25, 0x50]))).toBeNull();
    expect(detectFileType(bytesOf([0x4d, 0x5a, 0x90, 0x00]))).toBeNull();
  });
});

describe("scanDocument", () => {
  it("rejects a file whose signature disagrees with its declared type", async () => {
    const outcome = await scanDocument(PNG, "application/pdf");
    expect(outcome).toEqual({
      ok: false,
      reason: "TYPE_MISMATCH",
      note: expect.stringContaining("signature")
    });
    expect(matchesDeclaredType(PDF, "application/pdf")).toBe(true);
  });

  it("records SKIPPED when no scanner is configured", async () => {
    vi.stubEnv("CLAMAV_HOST", "");
    vi.stubEnv("KYC_REQUIRE_SCAN", "");
    expect(await scanDocument(PDF, "application/pdf")).toEqual({
      ok: true,
      status: "SKIPPED",
      note: "no scanner configured"
    });
  });

  it("refuses the upload when scanning is required but unavailable", async () => {
    vi.stubEnv("CLAMAV_HOST", "");
    vi.stubEnv("KYC_REQUIRE_SCAN", "1");
    expect(await scanDocument(PDF, "application/pdf")).toEqual({
      ok: false,
      reason: "SCAN_UNAVAILABLE",
      note: "malware scanning is required"
    });
  });
});
