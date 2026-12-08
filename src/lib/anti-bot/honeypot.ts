/**
 * 蜜罐陷阱（Honeypot）
 *
 * 在 HTML 中嵌入对正常人类不可见的隐藏链接。只要有请求访问该链接，
 * 即可 100% 判定为自动遍历页面的爬虫并封禁。
 *
 * 实现方式：
 * 1. 服务端生成一个唯一的蜜罐 URL（如 /anti-bot/honeypot/<token>）。
 * 2. 前端在页面中渲染一个 display:none 的 <a> 标签指向该 URL。
 * 3. 正常用户看不见也不会点击；爬虫抓取链接后访问，立即触发封禁。
 * 4. 服务端记录访问 IP、设备指纹、User-Agent，并返回 403 并标记为机器人。
 *
 * 安全设计：
 * - 返回模糊错误信息，不暴露具体风控规则
 * - 响应头禁止缓存，防止中间设备缓存 403 页面
 * - Token 使用加密安全随机生成，防止枚举
 */

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 蜜罐 URL 路径前缀 */
export const HONEYPOT_PATH_PREFIX = "/anti-bot/honeypot";

/** 蜜罐 token 长度（字节，生成 32 字符十六进制） */
export const HONEYPOT_TOKEN_BYTES = 16;

/** 蜜罐 token 正则：32 字符小写十六进制 */
export const HONEYPOT_TOKEN_REGEX = /^[0-9a-f]{32}$/;

// ---------------------------------------------------------------------------
// 生成函数
// ---------------------------------------------------------------------------

/**
 * 生成一个唯一的蜜罐 URL，前端将其渲染为隐藏链接。
 * 使用浏览器加密安全随机数（crypto.getRandomValues）。
 *
 * @returns 完整的蜜罐 URL 路径，如 /anti-bot/honeypot/<32hex>
 */
export function generateHoneypotUrl(): string {
  const array = new Uint8Array(HONEYPOT_TOKEN_BYTES);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(array);
  } else {
    // 服务端 Node.js 环境兜底
    for (let i = 0; i < HONEYPOT_TOKEN_BYTES; i += 1) {
      array[i] = Math.floor(Math.random() * 256);
    }
  }
  const token = Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${HONEYPOT_PATH_PREFIX}/${token}`;
}

/**
 * 从路径中提取蜜罐 token，并校验格式。
 *
 * @param pathname 请求路径
 * @returns 合法的 32 字符十六进制 token，或 null（非蜜罐路径/格式非法）
 */
export function extractHoneypotToken(pathname: string): string | null {
  if (typeof pathname !== "string") return null;
  if (!pathname.startsWith(`${HONEYPOT_PATH_PREFIX}/`)) return null;
  const token = pathname.slice(`${HONEYPOT_PATH_PREFIX}/`.length);
  if (HONEYPOT_TOKEN_REGEX.test(token)) return token;
  return null;
}

// ---------------------------------------------------------------------------
// 响应
// ---------------------------------------------------------------------------

/**
 * 蜜罐访问的标准化 403 响应。
 * 返回模糊错误信息，避免暴露具体风控规则给爬虫。
 *
 * @returns Next.js Response 对象，状态码 403，禁止缓存
 */
export function honeypotResponse(): Response {
  return new Response(
    JSON.stringify({ error: "FORBIDDEN", message: "Access denied" }),
    {
      status: 403,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Pragma": "no-cache"
      }
    }
  );
}