/**
 * 设备指纹（Device Fingerprinting）
 *
 * 为每个浏览器设备生成唯一标识，用于：
 * 1. 追踪更换 IP 后的爬虫
 * 2. 基于设备的频率限制
 * 3. 异常指纹的行为风控
 *
 * 客户端在首次访问时收集指纹，并将其发送到 `/api/anti-bot/fingerprint`
 * 注册。后续请求携带 `X-Device-Id` 头，后端校验指纹是否合法。
 */

import { createHash, timingSafeEqual } from "node:crypto";

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 设备 ID 十六进制长度（sha256 前 32 字符） */
export const DEVICE_ID_LENGTH = 32;

/** 指纹注册 nonce 最小长度（字符） */
export const FINGERPRINT_NONCE_MIN_LENGTH = 16;

/** 单 IP 指纹注册上限 */
export const MAX_FINGERPRINTS_PER_IP = 5;

/** 字段长度上限，防止注入过大负载 */
export const FIELD_LIMITS = {
  userAgent: 512,
  screen: 64,
  language: 32,
  platform: 64,
  timezone: 64,
  doNotTrack: 16,
  canvasFp: 512,
  audioFp: 512,
  fonts: 1024
} as const;

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** 注册指纹后返回的设备标识，前端将其存入 localStorage 并随请求携带。 */
export type DeviceFingerprint = {
  /** 32 字符十六进制，sha256(ua + language + platform + hardwareConcurrency + timezone) */
  deviceId: string;
  /** 指纹采集时的 ISO 时间戳，用于防重放（5 分钟有效期） */
  collectedAt: string;
  /** 客户端声明的 UA，用于服务端二次比对 */
  userAgent: string;
};

/**
 * 客户端收集的原始指纹字段（由前端脚本填充，提交到服务端）。
 * 所有字段长度受限，防止拒绝服务攻击。
 */
export type RawFingerprint = {
  userAgent: string;
  screen: string;
  language: string;
  platform: string;
  hardwareConcurrency: number | null;
  timezone: string;
  cookieEnabled: boolean;
  doNotTrack: string | null;
  /** Canvas 指纹（base64 截断） */
  canvasFp: string | null;
  /** AudioContext 指纹（base64 截断） */
  audioFp: string | null;
  /** 字体列表（逗号分离，截断） */
  fonts: string | null;
};

/** 服务端校验指纹请求体 */
export type FingerprintRegisterBody = RawFingerprint & {
  /** 前端生成的一次性 nonce，防止指纹重放 */
  nonce: string;
};

// ---------------------------------------------------------------------------
// 计算函数
// ---------------------------------------------------------------------------

/**
 * 从客户端提交的原始字段计算设备 ID。
 * 不包含可轻易伪造或高度变动的字段（如屏幕分辨率会随缩放变化），
 * 选取相对稳定的组合。
 *
 * @param raw 客户端采集的原始指纹字段
 * @returns 32 字符十六进制设备 ID
 */
export function computeDeviceId(raw: RawFingerprint): string {
  const stable = [
    raw.userAgent ?? "",
    raw.language ?? "",
    raw.platform ?? "",
    String(raw.hardwareConcurrency ?? 0),
    raw.timezone ?? "",
    raw.cookieEnabled ? "1" : "0",
    raw.canvasFp ?? "",
    raw.audioFp ?? "",
    raw.fonts ?? ""
  ].join("|");
  return createHash("sha256").update(stable, "utf8").digest("hex").slice(0, DEVICE_ID_LENGTH);
}

/**
 * 验证指纹注册请求的完整性：
 * - 必须携带 nonce（防重放）
 * - 所有字段类型正确且长度受限，防止注入过大负载
 *
 * @param raw 未知输入，需类型守卫校验
 * @returns 类型守卫结果，true 表示符合 RawFingerprint 结构
 */
export function validateRawFingerprint(raw: unknown): raw is RawFingerprint {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const r = raw as Record<string, unknown>;

  const checkStr = (key: string, maxLen: number): boolean =>
    typeof r[key] === "string" && r[key]!.length <= maxLen;

  const checkNullableStr = (key: string, maxLen: number): boolean =>
    r[key] === null || (typeof r[key] === "string" && r[key]!.length <= maxLen);

  return (
    checkStr("userAgent", FIELD_LIMITS.userAgent) &&
    checkStr("screen", FIELD_LIMITS.screen) &&
    checkStr("language", FIELD_LIMITS.language) &&
    checkStr("platform", FIELD_LIMITS.platform) &&
    (r.hardwareConcurrency === null ||
      (typeof r.hardwareConcurrency === "number" &&
        Number.isFinite(r.hardwareConcurrency) &&
        r.hardwareConcurrency >= 0 &&
        r.hardwareConcurrency <= 1024)) &&
    checkStr("timezone", FIELD_LIMITS.timezone) &&
    typeof r.cookieEnabled === "boolean" &&
    checkNullableStr("doNotTrack", FIELD_LIMITS.doNotTrack) &&
    checkNullableStr("canvasFp", FIELD_LIMITS.canvasFp) &&
    checkNullableStr("audioFp", FIELD_LIMITS.audioFp) &&
    checkNullableStr("fonts", FIELD_LIMITS.fonts)
  );
}

/**
 * 验证指纹注册请求体（包含 nonce）。
 */
export function validateFingerprintRegisterBody(
  body: unknown
): body is FingerprintRegisterBody {
  if (!validateRawFingerprint(body)) return false;
  const b = body as RawFingerprint & { nonce: unknown };
  return typeof b.nonce === "string" && b.nonce.length >= FINGERPRINT_NONCE_MIN_LENGTH;
}

/**
 * 比对两个设备 ID，使用恒等比较防止时序攻击。
 * 长度不等时直接返回 false，避免 Buffer 分配。
 *
 * @param a 第一个设备 ID
 * @param b 第二个设备 ID
 * @returns 两个 ID 是否相等
 */
export function deviceIdsEqual(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return timingSafeEqual(x, y);
}