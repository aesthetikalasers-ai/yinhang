/**
 * GET /api/anti-bot/challenge
 *
 * 返回服务端挑战 nonce，供前端计算请求签名。
 * 前端在首次访问或签名过期后调用此接口，获取 serverNonce。
 *
 * 响应：
 * {
 *   serverNonce: string,   // 服务端随机 nonce，必须包含在签名中
 *   expiresAt: string,     // 挑战过期时间（ISO）
 *   serverTime: string     // 服务端当前时间（ISO）
 * }
 */
import { NextResponse } from "next/server";
import { generateServerNonce } from "@/lib/anti-bot/token-sign";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const serverNonce = generateServerNonce();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 分钟有效

  return NextResponse.json(
    { serverNonce, expiresAt, serverTime: new Date().toISOString() },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Pragma": "no-cache"
      }
    }
  );
}