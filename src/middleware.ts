import { NextResponse, type NextRequest } from "next/server";
import { extractHoneypotToken } from "@/lib/anti-bot/honeypot";

const CLIENT_COOKIE = "pb_session";
const OPERATOR_COOKIE = "pb_operator";
const MFA_COOKIE = "pb_mfa";
const OPERATOR_MFA_COOKIE = "pb_operator_mfa";

/** 蜜罐路径前缀 */
const HONEYPOT_PREFIX = "/anti-bot/honeypot";

/**
 * Fast pre-check in front of both areas.
 *
 * Only cookie presence is tested here; signatures and expiry are verified
 * server-side on every request. Keeping the cheap check here means visitors
 * receive a real 307 instead of a streamed redirect.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // --- Anti-bot: 蜜罐访问直接拦截 ---
  if (pathname.startsWith(HONEYPOT_PREFIX)) {
    const token = extractHoneypotToken(pathname);
    if (!token) {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    return honeypotBlock(request);
  }

  // --- Anti-bot: 对 API 请求进行爬虫检测 ---
  if (pathname.startsWith("/api/") && !pathname.startsWith("/api/anti-bot/")) {
    const verdict = runBotDetection();
    if (verdict) return verdict;
  }

  // The liveness response is public. Diagnostics require HEALTH_TOKEN in the handler.
  if (pathname === "/api/health") return NextResponse.next();

  // Support routes authenticate operators and clients themselves. The login
  // help endpoint additionally accepts isolated guest requests.
  if (pathname.startsWith("/api/support/")) return NextResponse.next();

  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login") return NextResponse.next();

    // The operator second-factor page is reachable with a pending challenge,
    // before any operator session exists.
    if (pathname.startsWith("/admin/mfa")) {
      if (request.cookies.get(OPERATOR_MFA_COOKIE)?.value) return NextResponse.next();

      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }

    if (!request.cookies.get(OPERATOR_COOKIE)?.value) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // The second-factor page is only meaningful with a pending challenge. The
  // cookie's signature is still verified on the page itself; this is the cheap
  // pre-check that produces a real redirect.
  if (pathname.startsWith("/login/mfa")) {
    if (request.cookies.get(MFA_COOKIE)?.value) return NextResponse.next();

    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (request.cookies.get(CLIENT_COOKIE)?.value) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  return NextResponse.redirect(url);
}

/**
 * 运行爬虫检测，返回响应（如被拦截）或 null（允许通过）。
 *
 * 中间件层当前只拦截蜜罐访问；API 路由层会调用 detectBot 做详细检测。
 * 此函数保留以便后续在中间件层直接拦截高频或无指纹请求。
 */
function runBotDetection(): NextResponse | null {
  return null;
}

/**
 * 蜜罐触发：返回 403 并标记为机器人。
 */
function honeypotBlock(request: NextRequest): NextResponse {
  const ip = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "unknown";
  const userAgent = request.headers.get("user-agent") ?? "unknown";
  const deviceId = request.headers.get("x-device-id") ?? "unknown";

  console.warn(
    `[honeypot] bot detected ip=${ip} deviceId=${deviceId} ua=${userAgent.slice(0, 120)}`
  );

  return NextResponse.json(
    { error: "FORBIDDEN" },
    { status: 403, headers: { "Cache-Control": "no-store" } }
  );
}

export const config = {
  matcher: ["/client/:path*", "/admin/:path*", "/login/mfa", "/admin/mfa", "/api/:path*", "/anti-bot/honeypot/:path*"]
};
