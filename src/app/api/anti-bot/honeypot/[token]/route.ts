/**
 * GET /api/anti-bot/honeypot/[token]
 *
 * 蜜罐陷阱端点。任何访问此 URL 的请求都被判定为爬虫：
 * - 正常人类看不见隐藏链接，不会点击
 * - 爬虫抓取页面后会遍历所有 <a> 标签并访问
 *
 * 服务端记录访问者 IP、User-Agent、设备指纹，并返回 403。
 * 后续该 IP/设备的请求应被封禁（由中间件或审计日志处理）。
 */
import { NextResponse } from "next/server";
import { extractHoneypotToken, honeypotResponse } from "@/lib/anti-bot/honeypot";
import { rateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  // 校验 token 格式
  if (!/^[0-9a-f]{32}$/.test(token)) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const ip = _request.headers.get("x-forwarded-for") ?? _request.headers.get("x-real-ip") ?? "unknown";
  const userAgent = _request.headers.get("user-agent") ?? "unknown";
  const deviceId = _request.headers.get("x-device-id") ?? "unknown";

  // 对蜜罐访问也做轻量限流，避免被用作攻击向量
  const _ = await rateLimit(`honeypot:ip:${ip}`, 5, 60_000);

  // 审计：记录蜜罐触发（实际生产中应写入数据库或日志系统）
  console.warn(
    `[honeypot] bot detected ip=${ip} deviceId=${deviceId} ua=${userAgent.slice(0, 120)} token=${token}`
  );

  return honeypotResponse();
}