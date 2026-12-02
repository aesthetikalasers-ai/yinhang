import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "pb_session";

/**
 * Fast pre-check in front of the client area.
 *
 * Only the presence of the cookie is tested here; the signature and expiry are
 * verified server-side on every request. Keeping the cheap check here means an
 * unauthenticated visitor receives a real 307 instead of a streamed redirect.
 */
export function middleware(request: NextRequest) {
  if (request.cookies.get(SESSION_COOKIE)?.value) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/client/:path*"]
};
