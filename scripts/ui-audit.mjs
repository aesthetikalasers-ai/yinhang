/**
 * Layout regression audit for the client portal.
 *
 *   node scripts/ui-audit.mjs <sessionCookie> [route ...]
 *
 *   AUDIT_BASE=http://127.0.0.1:3432   AUDIT_LOCALE=zh   CHROME_PATH=...
 *
 * Walks every route at desktop and phone width through a real Chromium and
 * reports the four defects a screenshot cannot be trusted to reveal:
 *
 *   1. a box that reaches past the viewport (content cut on the right);
 *   2. text clipped inside its own `overflow:hidden` box;
 *   3. type below the readable floor (9.5px);
 *   4. an image without `alt`.
 *
 * Exits non-zero when anything is found, so it can gate a release the same way
 * `typecheck` and `test` do. Screenshots remain the way to judge craft; this is
 * the way to catch the class of bug that shipped a 406px panel into a 390px
 * viewport and a money value broken in half.
 */

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Any Chromium will do: an explicit CHROME_PATH, else the usual install paths. */
const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
].filter(Boolean);

const BROWSER = CANDIDATES.find((path) => existsSync(path));
if (!BROWSER) {
  console.error("No Chromium found. Set CHROME_PATH to a Chrome or Edge binary.");
  process.exit(1);
}

const PORT = 9344;
const BASE = process.env.AUDIT_BASE ?? "http://127.0.0.1:3432";
const LOCALE = process.env.AUDIT_LOCALE ?? "zh";
const WIDTHS = (process.env.AUDIT_WIDTHS ?? "1440,390").split(",").map(Number);

const cookie = process.argv[2];
if (!cookie) {
  console.error("usage: node scripts/ui-audit.mjs <sessionCookie> [route ...]");
  console.error("       AUDIT_BASE defaults to http://127.0.0.1:3432");
  process.exit(1);
}

const DEFAULT_ROUTES = [
  "/client",
  "/client/accounts",
  "/client/portfolio",
  "/client/holdings",
  "/client/transactions",
  "/client/kyc",
  "/client/messages",
  "/client/payees",
  "/client/statements",
  "/client/profile",
  "/client/settings",
  "/client/notifications"
];

const routes = (process.argv.slice(3).length ? process.argv.slice(3) : DEFAULT_ROUTES).map(normalizeRoute);

/**
 * Git Bash rewrites a leading `/` into a Windows install path, so
 * `/client/holdings` can arrive as `C:/Program Files/Git/client/holdings`.
 * Recover the route instead of failing with "invalid URL".
 */
function normalizeRoute(value) {
  const start = value.search(/\/(client|admin)(\/|$)/);
  const path = start >= 0 ? value.slice(start) : value;
  return path.startsWith("/") ? path : `/${path}`;
}

/**
 * Runs in the page. One expression, re-evaluated after each navigation, so the
 * script needs no bundler, no test framework and no build step of its own.
 */
const DIAGNOSTICS = `(() => {
  const vw = window.innerWidth;
  const name = (element) =>
    element.tagName.toLowerCase() + "." + String(element.className || "").trim().replace(/\\s+/g, ".");

  const insideScroller = (element) => {
    let parent = element.parentElement;
    while (parent && parent !== document.body) {
      if (/(auto|scroll)/.test(getComputedStyle(parent).overflowX)) return true;
      parent = parent.parentElement;
    }
    return false;
  };

  const overflow = [];
  for (const element of document.querySelectorAll("body *")) {
    const box = element.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    if (box.right > vw + 2 || box.left < -2) {
      if (insideScroller(element)) continue;
      overflow.push({ selector: name(element), left: Math.round(box.left), right: Math.round(box.right) });
    }
  }

  const clipped = [];
  for (const element of document.querySelectorAll("body *")) {
    const style = getComputedStyle(element);
    if (!/(hidden|clip)/.test(style.overflowX)) continue;
    if (element.clientWidth === 0 || element.scrollWidth <= element.clientWidth + 2) continue;
    const ownText = Array.from(element.childNodes).some((node) => node.nodeType === 3 && node.textContent.trim());
    if (!ownText) continue;
    clipped.push({ selector: name(element), needs: element.scrollWidth, has: element.clientWidth });
  }

  const tiny = [];
  for (const element of document.querySelectorAll("body *")) {
    const ownText = Array.from(element.childNodes).some((node) => node.nodeType === 3 && node.textContent.trim());
    if (!ownText) continue;
    const box = element.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    const size = parseFloat(getComputedStyle(element).fontSize);
    if (size < 9.5) {
      tiny.push({ selector: name(element), size, text: element.textContent.trim().slice(0, 28) });
    }
  }

  // The mobile table-to-card transform takes each cell's name from data-label.
  // A middle cell without one silently loses its label the moment a phone
  // narrows the table; the first cell (card title) and the trailing action cell
  // are unlabelled by design.
  const unlabelled = [];
  if (window.innerWidth < 760) {
    for (const cell of document.querySelectorAll(".data-table tbody td")) {
      if (cell.hasAttribute("data-label")) continue;
      const row = cell.parentElement;
      if (!row) continue;
      if (cell === row.firstElementChild || cell === row.lastElementChild) continue;
      unlabelled.push({ text: cell.textContent.trim().slice(0, 24) });
    }
  }

  const images = Array.from(document.images)
    .filter((image) => !image.hasAttribute("alt"))
    .map((image) => image.getAttribute("src") || "(inline)");

  return { viewport: vw, scrollWidth: document.documentElement.scrollWidth, overflow, clipped, tiny, unlabelled, images };
})()`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = await mkdtemp(join(tmpdir(), "pb-ui-audit-"));
const browser = spawn(BROWSER, [
  "--headless=new",
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--no-first-run",
  "--disable-gpu",
  "about:blank"
], { stdio: "ignore" });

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
socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (!message.id || !pending.has(message.id)) return;
  const { resolve, reject } = pending.get(message.id);
  pending.delete(message.id);
  if (message.error) reject(new Error(JSON.stringify(message.error)));
  else resolve(message.result);
};

function send(method, params = {}) {
  const id = (nextId += 1);
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) {
    throw new Error(String(result.exceptionDetails.exception?.description ?? "evaluate failed").slice(0, 240));
  }
  return result.result.value;
}

await send("Page.enable");
await send("Network.enable");
const { hostname } = new URL(BASE);
for (const [name, value] of [["pb_session", cookie], ["pb_locale", LOCALE]]) {
  await send("Network.setCookie", { name, value, domain: hostname, path: "/" });
}

const report = {};

for (const route of routes) {
  for (const width of WIDTHS) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height: width < 600 ? 844 : 900,
      deviceScaleFactor: 1,
      mobile: width < 600
    });
    await send("Page.navigate", { url: `${BASE}${route}` });

    // Server components stream in: the page title is the first thing that proves
    // the page resolved, rather than still showing a skeleton or error boundary.
    for (let i = 0; i < 20; i += 1) {
      await sleep(700);
      if (await evaluate("Boolean(document.querySelector('.page-title, .panel-title'))")) break;
    }
    // A cold compile often measures before the display font swaps in, which
    // misreports money values as wrapped.
    await evaluate("document.fonts.ready.then(() => true)");
    await sleep(500);

    report[`${route} @${width}`] = await evaluate(DIAGNOSTICS);
  }
}

socket.close();
browser.kill();
await sleep(300);

let failures = 0;
for (const [label, result] of Object.entries(report)) {
  const findings = [
    ...result.overflow.map((item) => `overflow ${item.selector} right=${item.right} (viewport ${result.viewport})`),
    ...result.clipped.map((item) => `clipped ${item.selector} needs ${item.needs}px, has ${item.has}px`),
    ...result.tiny.map((item) => `tiny ${item.size}px ${item.selector} "${item.text}"`),
    ...result.unlabelled.map((cell) => `td without data-label: "${cell.text}"`),
    ...result.images.map((src) => `no alt on ${src}`),
    ...(result.scrollWidth > result.viewport
      ? [`page scrolls sideways: ${result.scrollWidth}px > ${result.viewport}px`]
      : [])
  ];

  if (!findings.length) {
    console.log(`${label.padEnd(34)} ok`);
    continue;
  }

  failures += findings.length;
  console.log(`${label.padEnd(34)} ${findings.length} finding(s)`);
  for (const finding of findings.slice(0, 8)) console.log(`    ${finding}`);
  if (findings.length > 8) console.log(`    ... and ${findings.length - 8} more`);
}

await mkdir(".ui-audit", { recursive: true });
const outFile = join(".ui-audit", `report-${LOCALE}.json`);
await writeFile(outFile, JSON.stringify(report, null, 2));

console.log("");
console.log(failures === 0
  ? `clean: ${Object.keys(report).length} page views`
  : `${failures} finding(s) across ${Object.keys(report).length} page views`);
console.log(`report: ${outFile}`);
process.exit(failures === 0 ? 0 : 1);

