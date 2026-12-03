import { NextResponse, type NextRequest } from "next/server";

const CLIENT_COOKIE = "pb_session";
const OPERATOR_COOKIE = "pb_operator";
const MFA_COOKIE = "pb_mfa";
const OPERATOR_MFA_COOKIE = "pb_operator_mfa";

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

export const config = {
  matcher: ["/client/:path*", "/admin/:path*", "/login/mfa", "/admin/mfa"]
};
