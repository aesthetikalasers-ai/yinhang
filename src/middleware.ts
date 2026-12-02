import { NextResponse, type NextRequest } from "next/server";

const CLIENT_COOKIE = "pb_session";
const OPERATOR_COOKIE = "pb_operator";

/**
 * Fast pre-check in front of both areas.
 *
 * Only cookie presence is tested here; signatures and expiry are verified
 * server-side on every request. Keeping the cheap check here means visitors
 * receive a real 307 instead of a streamed redirect.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login") return NextResponse.next();

    if (!request.cookies.get(OPERATOR_COOKIE)?.value) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (request.cookies.get(CLIENT_COOKIE)?.value) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/client/:path*", "/admin/:path*"]
};
