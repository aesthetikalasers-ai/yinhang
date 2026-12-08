/**
 * 接口签名机制（Token / Sign）
 *
 * 要求每次敏感请求携带由前端 JS 动态生成的时效性签名，防止接口被
 * 直接重放调用。签名包含时间戳、随机数、请求参数哈希。
 *
 * 流程：
 * 1. 前端首次访问时从 `/api/anti-bot/challenge` 获取服务端 nonce。
 * 2. 前端计算 sign = sha256(serverNonce + timestamp + clientNonce + method + path + bodyHash)。
 * 3. 请求头携带：X-Request-Ts, X-Request-Nonce, X-Request-Sign。
 * 4. 服务端校验签名、时间戳窗口（±2 分钟）、nonce 是否已使用（防重放）。
 *
 * 安全属性：
 * - 时间戳窗口限制签名有效期，防止重放攻击
 * - 服务端 nonce 绑定会话，防止预计算攻击
 * - 恒等比较防止时序攻击
 * - 请求体哈希防止中间人篡改参数
 */

import { createHash, timingSafeEqual, randomBytes } from "node:crypto";

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 签名请求头名称 */
export const HEADER_TIMESTAMP = "X-Request-Ts";
export const HEADER_NONCE = "X-Request-Nonce";
export const HEADER_SIGN = "X-Request-Sign";
export const HEADER_DEVICE_ID = "X-Device-Id";

/** 签名有效窗口：2 分钟，防止重放攻击且容忍时钟偏差 */
export const SIGN_WINDOW_MS = 2 * 60 * 1000;

/** 客户端 nonce 长度（字节） */
export const CLIENT_NONCE_BYTES = 16;

/** 服务端挑战 nonce 长度（字节） */
export const SERVER_NONCE_BYTES = 32;

/** 签名字符串长度（sha256 十六进制） */
export const SIGN_HEX_LENGTH = 64;

/** 挑战 nonce 有效期：10 分钟 */
export const CHALLENGE_EXPIRY_MS = 10 * 60 * 1000;

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/**
 * 服务端挑战响应：前端在签名前必须先获取此 nonce。
 */
export type ChallengeResponse = {
  /** 服务端生成的 nonce，前端必须包含在签名中 */
  serverNonce: string;
  /** 挑战过期的 ISO 时间戳 */
  expiresAt: string;
  /** 服务端当前时间，供前端校准时钟偏差 */
  serverTime: string;
};

/** validateSignInput 的返回类型 */
export type SignValidationResult = {
  valid: boolean;
  /** 拒绝原因，仅供服务端日志，不返回给客户端 */
  reason?: string;
  /** 校验通过时的时间戳（毫秒） */
  timestampMs?: number;
};

// ---------------------------------------------------------------------------
// 随机数生成
// ---------------------------------------------------------------------------

/**
 * 生成服务端挑战 nonce（加密安全随机）。
 */
export function generateServerNonce(): string {
  return randomBytes(SERVER_NONCE_BYTES).toString("hex");
}

/**
 * 生成客户端一次性 nonce（加密安全随机）。
 */
export function generateClientNonce(): string {
  return randomBytes(CLIENT_NONCE_BYTES).toString("hex");
}

// ---------------------------------------------------------------------------
// 签名计算
// ---------------------------------------------------------------------------

/**
 * 计算请求签名。
 *
 * sign = sha256(serverNonce + "|" + timestamp + "|" + clientNonce + "|" + method + "|" + path + "|" + bodyHash)
 *
 * @param serverNonce 服务端挑战 nonce
 * @param timestamp 毫秒时间戳
 * @param clientNonce 客户端随机数（十六进制）
 * @param method HTTP 方法（将被转为大写）
 * @param path 请求路径（必须与客户端完全一致，建议不含查询字符串）
 * @param body 请求体字符串（无体为空字符串）
 * @returns 64 字符十六进制签名
 */
export function computeSign(
  serverNonce: string,
  timestamp: number,
  clientNonce: string,
  method: string,
  path: string,
  body: string
): string {
  if (!serverNonce || typeof serverNonce !== "string") {
    throw new Error("serverNonce must be a non-empty string");
  }
  if (!Number.isFinite(timestamp) || timestamp < 0) {
    throw new Error("timestamp must be a non-negative finite number");
  }
  if (!clientNonce || typeof clientNonce !== "string") {
    throw new Error("clientNonce must be a non-empty string");
  }
  if (!method || typeof method !== "string") {
    throw new Error("method must be a non-empty string");
  }
  if (typeof path !== "string") {
    throw new Error("path must be a string");
  }
  if (typeof body !== "string") {
    throw new Error("body must be a string");
  }

  const bodyHash = createHash("sha256").update(body, "utf8").digest("hex");
  const message = [
    serverNonce,
    String(timestamp),
    clientNonce,
    method.toUpperCase(),
    path,
    bodyHash
  ].join("|");
  return createHash("sha256").update(message, "utf8").digest("hex");
}

// ---------------------------------------------------------------------------
// 签名验证
// ---------------------------------------------------------------------------

/**
 * 服务端校验签名完整性（不检查 nonce 是否已使用，由调用方在存储层处理）。
 *
 * 校验顺序：
 * 1. 时间戳格式与有效性
 * 2. 时间窗口（±2 分钟）
 * 3. 客户端 nonce 长度
 * 4. 签名长度
 * 5. 签名值恒等比较（防时序攻击）
 *
 * @returns 校验结果，valid 为 true 时 timestampMs 可用
 */
export function validateSignInput({
  timestamp,
  clientNonce,
  sign,
  serverNonce,
  method,
  path,
  body,
  now = Date.now()
}: {
  timestamp: string | number;
  clientNonce: string;
  sign: string;
  serverNonce: string;
  method: string;
  path: string;
  body: string;
  now?: number;
}): SignValidationResult {
  const ts = typeof timestamp === "string" ? Number(timestamp) : timestamp;

  // 1. 时间戳格式
  if (!Number.isFinite(ts) || ts < 0) {
    return { valid: false, reason: "INVALID_TIMESTAMP" };
  }

  // 2. 时间窗口校验：±2 分钟
  const age = Math.abs(now - ts);
  if (age > SIGN_WINDOW_MS) {
    return { valid: false, reason: "TIMESTAMP_OUT_OF_WINDOW" };
  }

  // 3. 客户端 nonce 长度校验（十六进制编码后应为 32 字符）
  if (
    typeof clientNonce !== "string" ||
    clientNonce.length !== CLIENT_NONCE_BYTES * 2
  ) {
    return { valid: false, reason: "INVALID_CLIENT_NONCE" };
  }

  // 4. 签名长度校验（sha256 hex = 64 字符）
  if (typeof sign !== "string" || sign.length !== SIGN_HEX_LENGTH) {
    return { valid: false, reason: "INVALID_SIGN" };
  }

  // 5. 计算预期签名并恒等比较防止时序攻击
  const expected = computeSign(serverNonce, ts, clientNonce, method, path, body);
  const a = Buffer.from(sign, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { valid: false, reason: "SIGN_MISMATCH" };
  }

  return { valid: true, timestampMs: ts };
}

// ---------------------------------------------------------------------------
// 辅助工具
// ---------------------------------------------------------------------------

/**
 * 从请求体中提取用于签名的 body 字符串。
 * 对于 GET/HEAD/DELETE 通常为空字符串。
 *
 * @param body 请求体（字符串、Buffer、对象或 null）
 * @returns 用于签名计算的 UTF-8 字符串
 */
export function bodyToString(body: unknown): string {
  if (body === null || body === undefined) return "";
  if (typeof body === "string") return body;
  if (Buffer.isBuffer(body)) return body.toString("utf8");
  try {
    const json = JSON.stringify(body);
    if (json !== undefined) return json;
    return String(body);
  } catch {
    return String(body);
  }
}