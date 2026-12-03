import { headers } from "next/headers";

/**
 * Basic connection facts for the session audit list.
 *
 * Nothing here identifies a person: the user agent is reduced to a browser and
 * platform label, and the address is read from the proxy headers the host sets.
 * On Vercel `x-forwarded-for` is populated; locally it is absent, which is why
 * the UI renders the address line only when a value exists.
 */

export type RequestContext = {
  browser: string;
  platform: string;
  ip: string | null;
};

/** Browser and platform label from a user-agent string; shared with sessions. */
export function describeUserAgent(userAgent: string): { browser: string; platform: string } {
  return { browser: detectBrowser(userAgent), platform: detectPlatform(userAgent) };
}

function detectBrowser(userAgent: string): string {
  if (/Edg\//.test(userAgent)) return "Edge";
  if (/OPR\//.test(userAgent)) return "Opera";
  if (/Firefox\//.test(userAgent)) return "Firefox";
  if (/Chrome\//.test(userAgent)) return "Chrome";
  if (/Safari\//.test(userAgent)) return "Safari";
  return "Browser";
}

function detectPlatform(userAgent: string): string {
  if (/iPhone/.test(userAgent)) return "iPhone";
  if (/iPad/.test(userAgent)) return "iPad";
  if (/Android/.test(userAgent)) return "Android";
  if (/Mac OS X/.test(userAgent)) return "macOS";
  if (/Windows/.test(userAgent)) return "Windows";
  if (/Linux/.test(userAgent)) return "Linux";
  return "Unknown";
}

export async function getRequestContext(): Promise<RequestContext> {
  const store = await headers();
  const userAgent = store.get("user-agent") ?? "";
  const forwarded = store.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || store.get("x-real-ip") || null;

  return { browser: detectBrowser(userAgent), platform: detectPlatform(userAgent), ip };
}
