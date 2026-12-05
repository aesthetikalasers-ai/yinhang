/**
 * Screenshots of the client portal at desktop and phone widths, captured by
 * driving the installed Edge through the DevTools protocol.
 *
 *   node scripts/shots.mjs <sessionCookie> [path] [outDir]
 *
 * Prints one PNG for 1440px and one for 390px, so a change can be judged on both
 * layouts without a screenshot library or a running browser test suite.
 */

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Any Chromium will do: an explicit CHROME_PATH, else the usual install paths. */
const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
].filter(Boolean);

const EDGE = CANDIDATES.find((path) => existsSync(path));
if (!EDGE) {
  console.error("No Chromium found. Set CHROME_PATH to a Chrome or Edge binary.");
  process.exit(1);
}

const PORT = 9333;
const BASE = process.env.SHOT_BASE ?? "http://127.0.0.1:3432";

const cookie = process.argv[2];
const pagePath = normalizeRoute(process.argv[3] ?? "/client/accounts");
const outDir = process.argv[4] ?? ".shots";
if (!cookie) {
  console.error("usage: node scripts/shots.mjs <cookie> [path] [outDir]");
  process.exit(1);
}

/**
 * Git Bash rewrites a leading `/` into a Windows install path, so `/client` can
 * arrive as `C:/Program Files/Git/client`. Recover the route instead of failing
 * with "invalid URL" — this is the only form of the argument that works from the
 * shell this project is developed in.
 */
function normalizeRoute(value) {
  const start = value.search(/\/(client|admin|login)(\/|$)/);
  const route = start >= 0 ? value.slice(start) : value;
  return route.startsWith("/") ? route : `/${route}`;
}

const profile = await mkdtemp(join(tmpdir(), "pb-shots-"));
const edge = spawn(EDGE, [
  "--headless=new",
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--no-first-run",
  "--disable-gpu",
  "about:blank"
], { stdio: "ignore" });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function target() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((item) => item.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      /* still starting */
    }
    await sleep(250);
  }
  throw new Error("browser did not expose a page target");
}

const socket = new WebSocket(await target());
await new Promise((resolve, reject) => {
  socket.onopen = resolve;
  socket.onerror = reject;
});

let nextId = 0;
const pending = new Map();
const listeners = new Set();
socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(JSON.stringify(message.error)));
    else resolve(message.result);
    return;
  }
  for (const listener of listeners) listener(message);
};

function send(method, params = {}) {
  const id = (nextId += 1);
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

function once(method) {
  return new Promise((resolve) => {
    const listener = (message) => {
      if (message.method === method) {
        listeners.delete(listener);
        resolve(message.params);
      }
    };
    listeners.add(listener);
  });
}

await send("Page.enable");
await send("Network.enable");
const { hostname } = new URL(BASE);
for (const [name, value] of [["pb_session", cookie], ["pb_locale", "zh"]]) {
  await send("Network.setCookie", { name, value, domain: hostname, path: "/" });
}


// Optional geometry dump: SHOT_PROBE=".selector,.selector" prints each box, so a
// clipped row or a value on two lines can be confirmed instead of guessed.
const PROBE = process.env.SHOT_PROBE ?? "";

const name = pagePath.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "page";
await mkdir(outDir, { recursive: true });

for (const width of [1440, 390]) {
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height: 900,
    deviceScaleFactor: 1,
    mobile: width < 600
  });
  const loaded = once("Page.loadEventFired");
  await send("Page.navigate", { url: `${BASE}${pagePath}` });
  await loaded;
  await sleep(700);

  if (PROBE) {
    const expression = `(${JSON.stringify(PROBE)}).split(",").map((sel) => {
      const el = document.querySelector(sel.trim());
      if (!el) return { sel, missing: true };
      const r = el.getBoundingClientRect();
      return { sel, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom) };
    })`;
    const probeResult = await send("Runtime.evaluate", { expression, returnByValue: true });
    console.log(JSON.stringify(probeResult.result.value));
  }

  const metrics = await send("Page.getLayoutMetrics");
  const height = Math.min(Math.ceil(metrics.cssContentSize.height), 2600);
  const { data } = await send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height, scale: 1 }
  });
  const file = join(outDir, `${name}-${width}.png`);
  await writeFile(file, Buffer.from(data, "base64"));
  console.log(file);
}

socket.close();
edge.kill();
await sleep(300);