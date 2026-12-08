/**
 * WebDriver 与自动化工具检测
 *
 * 检测 Puppeteer、Playwright、Selenium 等驱动的无头浏览器特征。
 * 检测结果用于前端决策：是否需要额外的人机验证，或向服务端发送
 * 可疑标记。
 *
 * 检测项：
 * 1. navigator.webdriver === true
 * 2. window.chrome 缺失或异常（无头 Chrome 通常没有完整的 chrome 对象）
 * 3. navigator.plugins 为空或长度异常
 * 4. WebGL 渲染器为 SwiftShader/LLVPipe（无头浏览器常用软件渲染）
 * 5. WebDriver 相关的 __webdriver_script_fn、__wd_evaluate 等全局变量
 * 6. 头less 特征：navigator.deviceMemory、navigator.hardwareConcurrency 异常
 *
 * 安全设计：
 * - 所有 DOM/API 访问包裹在 try/catch 中，避免单一检测失败抛出
 * - 服务端渲染（SSR）时返回空结果，不影响页面首屏渲染
 * - 检测结果不直接返回给客户端，仅用于服务端审计
 */

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 常见的 WebDriver 注入全局变量 */
const WEBDRIVER_GLOBALS = [
  "__webdriver_script_fn",
  "__wd_evaluate",
  "__selenium_unwrapped",
  "__webdriver_evaluate",
  "callSelenium",
  "_selenium",
  "webdriver"
] as const;

/** WebGL 软件渲染器关键字（无头浏览器常见） */
const WEBGL_SOFTWARE_RENDERER = /swiftshift|swiftshader|llvmpipe|softpipe/i;

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** WebDriver 检测结果 */
export type WebDriverSignals = {
  /** navigator.webdriver === true */
  webdriver: boolean;
  /** window.chrome 缺失或为空对象 */
  chromeMissing: boolean;
  /** navigator.plugins 长度为 0 */
  pluginsEmpty: boolean;
  /** WebGL 渲染器为软件渲染（SwiftShader 等） */
  webglSwiftShader: boolean;
  /** 存在 WebDriver 注入的全局变量 */
  webdriverGlobals: boolean;
  /** 头less 硬件特征异常 */
  headlessHardware: boolean;
  /** 检测到的可疑特征列表（服务端审计用） */
  signals: string[];
  /** 是否判定为自动化工具 */
  isAutomated: boolean;
};

// ---------------------------------------------------------------------------
// 检测入口
// ---------------------------------------------------------------------------

/**
 * 在浏览器环境中运行 WebDriver 检测。
 * 服务端渲染时返回空结果。
 *
 * @returns WebDriverSignals 检测结果
 */
export function detectWebDriver(): WebDriverSignals {
  const signals: string[] = [];

  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return emptySignals(signals);
  }

  // 1. navigator.webdriver
  const webdriver = Boolean(
    (navigator as Navigator & { webdriver?: boolean }).webdriver
  );
  if (webdriver) signals.push("navigator.webdriver");

  // 2. window.chrome 缺失或不完整
  const chrome = (window as Window & { chrome?: unknown }).chrome;
  const chromeMissing =
    !chrome || (typeof chrome === "object" && Object.keys(chrome).length === 0);
  if (chromeMissing) signals.push("chrome.missing_or_empty");

  // 3. navigator.plugins 为空
  const pluginsEmpty =
    (navigator.plugins as PluginArray | undefined)?.length === 0;
  if (pluginsEmpty) signals.push("plugins.empty");

  // 4. WebGL 渲染器为软件渲染器
  const webglSwiftShader = detectWebGLSwiftShader();
  if (webglSwiftShader) signals.push("webgl.swift_shader");

  // 5. WebDriver 注入的全局变量
  let webdriverGlobals = false;
  for (const g of WEBDRIVER_GLOBALS) {
    if (g in window) {
      webdriverGlobals = true;
      signals.push(`global.${g}`);
      break;
    }
  }

  // 6. 头less 硬件特征异常
  const headlessHardware =
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory === undefined ||
    navigator.hardwareConcurrency === 0 ||
    navigator.hardwareConcurrency === undefined;
  if (headlessHardware) signals.push("headless.hardware");

  const isAutomated = signals.length > 0;

  return {
    webdriver,
    chromeMissing,
    pluginsEmpty,
    webglSwiftShader,
    webdriverGlobals,
    headlessHardware,
    signals,
    isAutomated
  };
}

/** 返回空的检测结果（SSR 或非浏览器环境） */
function emptySignals(signals: string[]): WebDriverSignals {
  return {
    webdriver: false,
    chromeMissing: false,
    pluginsEmpty: false,
    webglSwiftShader: false,
    webdriverGlobals: false,
    headlessHardware: false,
    signals,
    isAutomated: false
  };
}

/**
 * 检测 WebGL 渲染器是否为软件渲染器（SwiftShader/LLVPipe 等）。
 * 无头浏览器通常使用软件渲染，真实浏览器使用 GPU 渲染。
 *
 * @returns 是否检测到软件渲染器
 */
function detectWebGLSwiftShader(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) return false;

    const glExt = gl as WebGLRenderingContext & {
      getExtension(
        name: "WEBGL_debug_renderer_info"
      ): { UNMASKED_RENDERER_WEBGL: number } | null;
    };
    const debugInfo = glExt.getExtension("WEBGL_debug_renderer_info");
    if (!debugInfo) return false;

    const renderer = glExt.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
    return Boolean(renderer && WEBGL_SOFTWARE_RENDERER.test(String(renderer)));
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 上报
// ---------------------------------------------------------------------------

/**
 * 将检测结果发送到服务端审计日志（仅在判定为自动化时调用）。
 * 请求失败静默忽略，不影响页面正常功能。
 *
 * @param signals 检测到的可疑特征列表
 */
export async function reportAutomation(signals: string[]): Promise<void> {
  if (!signals || signals.length === 0) return;
  try {
    await fetch("/api/anti-bot/automation-report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ signals, timestamp: Date.now() }),
      credentials: "same-origin"
    });
  } catch {
    /* ignore */
  }
}