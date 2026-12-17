import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import { activeThreads, guestLifetime } from "@/lib/support/guest";

const supervisor = vi.hoisted(() => vi.fn());
vi.mock("@/lib/operator/current", () => ({ getOperator: async () => ({ id: "operator" }) }));
vi.mock("@/lib/support/access", () => ({ isSupportOversight: supervisor }));

function request(cookie = "", body?: string, query = "") {
  return new NextRequest("https://example.org/api/support/login" + query, {
    method: body === undefined ? "GET" : "POST", body,
    headers: { cookie, "x-login-help": "1" }
  });
}

it("isolates guest conversations and allows only supervisor replies", async () => {
  vi.stubEnv("DATA_DIR", await mkdtemp(tmpdir() + "/guest-test-"));
  vi.stubEnv("DATABASE_URL", "");
  try {
    const { GET, POST } = await import("./route");
    expect((await POST(request("", "   "))).status).toBe(400);
    const a = await POST(request("", "first"));
    const cookie = a.headers.get("set-cookie")!.split(";")[0];
    const [{ id }] = await a.json();
    const b = await POST(request("", "second"));
    const other = b.headers.get("set-cookie")!.split(";")[0];
    expect((await GET(request(other, undefined, "?desk"))).status).toBe(403);
    expect((await POST(request(other, "fake", "?desk=" + id))).status).toBe(403);
    supervisor.mockResolvedValue(true);
    expect(await (await GET(request("", undefined, "?desk"))).json()).toHaveLength(2);
    expect((await POST(request("", "reply", "?desk=" + id))).status).toBe(200);
    await POST(request(cookie, "follow up"));
    expect(await (await GET(request(cookie))).json()).toMatchObject([{ messages: [
      { body: "first", staff: false }, { body: "reply", staff: true }, { body: "follow up", staff: false }
    ] }]);
    expect(await (await GET(request(other))).json()).toMatchObject([{ messages: [{ body: "second" }] }]);
    expect(await (await GET(request())).json()).toEqual([]);
  } finally {
    vi.unstubAllEnvs();
  }
});

it("keeps legacy replies until expiry", () => {
  const old = [{ id: "legacy", issue: 0, reply: 1, time: 100 }];
  expect(activeThreads(old, 200)[0].messages).toHaveLength(2);
  expect(activeThreads(old, 100 + guestLifetime)).toEqual([]);
});
