/**
 * POST /api/anti-bot/fingerprint
 *
 * 前端将采集到的设备指纹提交给服务端，服务端计算 deviceId 并返回。
 * 前端将 deviceId 存入 localStorage，后续请求携带 X-Device-Id 头。
 *
 * 请求体（RawFingerprint + nonce）：
 * {
 *   userAgent, screen, language, platform, hardwareConcurrency,
 *   timezone, cookieEnabled, doNotTrack, canvasFp, audioFp, fonts,
 *   nonce // 前端一次性随机数，防重放
 * }
 *
 * 响应：
 * { deviceId: string, collectedAt: string }
 */
import { NextResponse } from "next/server";
import { computeDeviceId, validateRawFingerprint, type RawFingerprint } from "@/lib/anti-bot/fingerprint";
import { rateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "unknown";

  // 基于 IP 的指纹注册频率限制，防止恶意注册大量设备
  const ipLimit = await rateLimit(`fp:ip:${ip}`, 10, 60_000);
  if (!ipLimit.ok) {
    return NextResponse.json(
      { error: "TOO_MANY_REQUESTS" },
      { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "60" } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const raw = body as RawFingerprint & { nonce?: string };
  if (!validateRawFingerprint(raw)) {
    return NextResponse.json({ error: "INVALID_FINGERPRINT" }, { status: 400 });
  }
  if (typeof raw.nonce !== "string" || raw.nonce.length < 16) {
    return NextResponse.json({ error: "MISSING_NONCE" }, { status: 400 });
  }

  const deviceId = computeDeviceId(raw);

  return NextResponse.json(
    {
      deviceId,
      collectedAt: new Date().toISOString()
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}