/**
 * 客户端设备指纹采集
 *
 * 在浏览器环境中收集以下特征，生成设备唯一标识：
 * - User-Agent、屏幕分辨率、语言、平台、硬件并发数、时区
 * - Canvas 指纹、AudioContext 指纹、字体列表
 * - Cookie 启用状态、DoNotTrack 标志
 *
 * 采集完成后将指纹提交到 /api/anti-bot/fingerprint，获取 deviceId，
 * 并将 deviceId 存入 localStorage，后续请求携带 X-Device-Id 头。
 */

import type { RawFingerprint } from "@/lib/anti-bot/fingerprint";

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** localStorage 中存储的设备 ID 键名 */
export const DEVICE_ID_STORAGE_KEY = "pb_device_id";

/** 指纹注册 API 路径 */
export const FINGERPRINT_REGISTER_API = "/api/anti-bot/fingerprint";

// ---------------------------------------------------------------------------
// 环境检测
// ---------------------------------------------------------------------------

/**
 * 检测是否在浏览器环境中运行。
 */
export function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof navigator !== "undefined";
}

/**
 * 采集 Canvas 指纹：绘制固定文本并导出 DataURL 的截断哈希。
 * 不同浏览器/操作系统的字体渲染和抗锯齿差异会产生不同结果。
 */
function collectCanvasFingerprint(): string | null {
  if (!isBrowser()) return null;
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    canvas.width = 200;
    canvas.height = 50;
    ctx.textBaseline = "top";
    ctx.font = "16px 'Arial', 'Times New Roman'";
    ctx.fillStyle = "#f60";
    ctx.fillRect(0, 0, 200, 50);
    ctx.fillStyle = "#069";
    ctx.fillText("Private Bank Device Fingerprint", 10, 10);
    ctx.fillStyle = "rgba(102, 204, 0, 0.7)";
    ctx.fillText("Mizuho Wealth Management", 10, 30);
    const dataUrl = canvas.toDataURL();
    return dataUrl.slice(0, 120);
  } catch {
    return null;
  }
}

/**
 * 采集 AudioContext 指纹：播放固定频率的振荡器并分析频谱。
 * 不同音频栈实现会产生细微差异。
 */
function collectAudioFingerprint(): string | null {
  if (!isBrowser()) return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const AC = win.AudioContext ?? win.webkitAudioContext;
  if (!AC) return null;
  try {
    const ac = new AC();
    const oscillator = ac.createOscillator();
    const analyser = ac.createAnalyser();
    const gain = ac.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(440, ac.currentTime);
    oscillator.connect(analyser);
    analyser.connect(gain);
    gain.connect(ac.destination);
    oscillator.start();
    const buffer = new Float32Array(analyser.fftSize);
    analyser.getFloatFrequencyData(buffer);
    const sample = buffer.slice(0, 32).join(",");
    oscillator.stop();
    try {
      ac.close();
    } catch {
      /* ignore */
    }
    return sample.slice(0, 120);
  } catch {
    return null;
  }
}

/**
 * 采集字体列表：通过测量特定文本在不同字体下的渲染宽度，
 * 推断系统是否安装了该字体。
 */
function collectFonts(): string | null {
  if (!isBrowser()) return null;
  try {
    const testString = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const testSize = "72px";
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const fontList = [
      "Arial", "Arial Black", "Arial Narrow", "Times New Roman", "Times", "Verdana",
      "Trebuchet MS", "Georgia", "Courier New", "Courier", "Comic Sans MS", "Impact",
      "Lucida Console", "Lucida Sans Unicode", "Palatino Linotype", "Book Antiqua",
      "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", "PingFang SC",
      "Hiragino Sans GB", "Microsoft YaHei", "SimSun", "SimHei"
    ];

    const detected: string[] = [];
    const baseWidth = ctx.measureText(testString).width;

    for (const font of fontList) {
      ctx.font = `${testSize} "${font}"`;
      const width = ctx.measureText(testString).width;
      if (Math.abs(width - baseWidth) > 0.5) {
        detected.push(font);
      }
    }

    return detected.length > 0 ? detected.join(",") : null;
  } catch {
    return null;
  }
}

/**
 * 采集完整设备指纹。
 *
 * @returns RawFingerprint 对象，所有字段均可为空/ null（降级安全）
 */
export function collectFingerprint(): RawFingerprint {
  const fp: RawFingerprint = {
    userAgent: isBrowser() ? (navigator.userAgent ?? "") : "",
    screen: isBrowser() ? `${window.screen.width}x${window.screen.height}` : "",
    language: isBrowser() ? (navigator.language ?? "") : "",
    platform: isBrowser() ? (navigator.platform ?? "") : "",
    hardwareConcurrency: isBrowser() ? navigator.hardwareConcurrency ?? null : null,
    timezone: isBrowser() ? Intl.DateTimeFormat().resolvedOptions().timeZone : "",
    cookieEnabled: isBrowser() ? navigator.cookieEnabled : false,
    doNotTrack: isBrowser() ? (navigator.doNotTrack ?? null) : null,
    canvasFp: collectCanvasFingerprint(),
    audioFp: collectAudioFingerprint(),
    fonts: collectFonts()
  };
  return fp;
}

/**
 * 生成一次性客户端 nonce（用于指纹注册防重放）。
 * 使用浏览器加密安全随机数（crypto.getRandomValues）。
 *
 * @returns 32 字符十六进制 nonce
 */
export function generateClientNonce(): string {
  const array = new Uint8Array(16);
  if (isBrowser() && window.crypto) {
    window.crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < 16; i++) array[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * 从 localStorage 读取已缓存的 deviceId。
 *
 * @returns 缓存的 deviceId，或 null（不存在/读取失败/非浏览器环境）
 */
export function getStoredDeviceId(): string | null {
  if (!isBrowser()) return null;
  try {
    return localStorage.getItem(DEVICE_ID_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * 将 deviceId 缓存到 localStorage。写入失败静默忽略。
 *
 * @param deviceId 设备标识
 */
export function storeDeviceId(deviceId: string): void {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, deviceId);
  } catch {
    /* ignore */
  }
}

/**
 * 提交指纹到服务端并返回 deviceId。
 * 如果本地已有缓存，直接返回缓存值，避免重复提交。
 *
 * @returns 服务端返回的 deviceId，失败返回 null
 */
export async function registerFingerprint(): Promise<string | null> {
  const stored = getStoredDeviceId();
  if (stored) return stored;

  const fp = collectFingerprint();
  const nonce = generateClientNonce();

  try {
    const res = await fetch(FINGERPRINT_REGISTER_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...fp, nonce }),
      credentials: "same-origin"
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && typeof data === "object" && "deviceId" in data) {
      const deviceId = (data as { deviceId: string }).deviceId;
      if (typeof deviceId === "string" && deviceId.length > 0) {
        storeDeviceId(deviceId);
        return deviceId;
      }
    }
    return null;
  } catch {
    return null;
  }
}