/**
 * 爬虫行为检测（Bot Detection）
 *
 * 整合设备指纹、请求签名、蜜罐访问、频率限制等信号，判定请求是否
 * 来自自动化工具。可疑请求不直接报错，而是返回“投毒”数据或弹出
 * 验证码，避免暴露风控规则。
 *
 * 检测原则：
 * - 蜜罐触发即 100% 判定为爬虫，直接阻断
 * - 签名无效视为高风险，直接阻断
 * - 缺少设备指纹视为中风险，触发验证码挑战
 * - 频率超限视为高风险，直接阻断
 * - 多个中风险信号叠加会升级为高风险
 */

import { NextResponse } from "next/server";
import { validateSignInput, type SignValidationResult } from "./token-sign";
import { rateLimit } from "@/lib/security/rate-limit";

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 检测规则阈值 */
const DETECTION = {
  /** 高频请求：单 IP 每 10 秒超过 20 次 */
  rateLimitIp: { limit: 20, windowMs: 10_000 },
  /** 高频请求：单设备每 10 秒超过 30 次 */
  rateLimitDevice: { limit: 30, windowMs: 10_000 },
  /** 缺少设备指纹的请求视为可疑（正常浏览器应有） */
  missingDevicePenalty: true
} as const;

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

/** 检测结果 */
export type BotVerdict = {
  /** 是否判定为机器人 */
  isBot: boolean;
  /** 风险等级：low / medium / high */
  risk: "low" | "medium" | "high";
  /** 触发的理由（仅供服务端日志，不返回给客户端） */
  reasons: string[];
  /** 建议动作：allow / challenge / block / tarpit */
  action: "allow" | "challenge" | "block" | "tarpit";
};

/** 检测上下文 */
export type BotContext = {
  ip: string | null;
  userAgent: string | null;
  deviceId: string | null;
  timestamp: string | number | null;
  clientNonce: string | null;
  sign: string | null;
  method: string;
  path: string;
  body: string;
  /** 当前会话的服务端 nonce，用于签名校验 */
  serverNonce: string;
  /** 是否为蜜罐路径访问 */
  isHoneypot: boolean;
};

// ---------------------------------------------------------------------------
// 主检测入口
// ---------------------------------------------------------------------------

/**
 * 主检测入口：根据请求上下文返回风控 verdict。
 *
 * 检测顺序：
 * 1. 蜜罐访问 → 直接阻断（高风险）
 * 2. 缺少设备指纹 → 中风险
 * 3. 签名校验失败 → 高风险
 * 4. IP 频率超限 → 高风险
 * 5. 设备频率超限 → 高风险
 *
 * @param ctx 请求上下文
 * @returns 风控判定结果
 */
export async function detectBot(ctx: BotContext): Promise<BotVerdict> {
  const reasons: string[] = [];
  let risk: "low" | "medium" | "high" = "low";

  // 1. 蜜罐访问：100% 判定为爬虫，直接阻断
  if (ctx.isHoneypot) {
    reasons.push("HONEYPOT_ACCESSED");
    return { isBot: true, risk: "high", reasons, action: "block" };
  }

  // 2. 缺少设备指纹：正常浏览器应携带 X-Device-Id
  if (!ctx.deviceId || ctx.deviceId.length < 32) {
    reasons.push("MISSING_DEVICE_ID");
    risk = "medium";
  }

  // 3. 签名校验：非 GET 或 API 接口必须携带有效签名
  if (ctx.method !== "GET" || ctx.path.startsWith("/api/")) {
    const signResult = validateSignInput({
      timestamp: ctx.timestamp ?? 0,
      clientNonce: ctx.clientNonce ?? "",
      sign: ctx.sign ?? "",
      serverNonce: ctx.serverNonce,
      method: ctx.method,
      path: ctx.path,
      body: ctx.body
    });
    if (!signResult.valid) {
      reasons.push(`INVALID_SIGN:${signResult.reason}`);
      risk = "high";
    }
  }

  // 4. 频率限制：基于 IP
  if (ctx.ip) {
    const ipResult = await rateLimit(
      `bot:ip:${ctx.ip}`,
      DETECTION.rateLimitIp.limit,
      DETECTION.rateLimitIp.windowMs
    );
    if (!ipResult.ok) {
      reasons.push("RATE_LIMIT_IP");
      risk = "high";
    }
  }

  // 5. 频率限制：基于设备指纹
  if (ctx.deviceId) {
    const devResult = await rateLimit(
      `bot:device:${ctx.deviceId}`,
      DETECTION.rateLimitDevice.limit,
      DETECTION.rateLimitDevice.windowMs
    );
    if (!devResult.ok) {
      reasons.push("RATE_LIMIT_DEVICE");
      risk = "high";
    }
  }

  const isBot = reasons.length > 0;

  // 决策逻辑：高风险直接阻断，中风险触发挑战，低风险放行
  let action: BotVerdict["action"] = "allow";
  if (risk === "high") {
    action = "block";
  } else if (risk === "medium") {
    action = "challenge";
  }

  return { isBot, risk, reasons, action };
}

/**
 * 根据 verdict 生成 HTTP 响应。
 * - block: 返回 403，不透露具体理由
 * - challenge: 返回 429 + Retry-After，建议客户端进行人机验证
 * - tarpit: 返回 200 但数据被投毒（由调用方在业务层处理）
 * - allow: 返回 null，继续正常处理
 *
 * @param verdict 风控判定结果
 * @returns NextResponse（阻断/挑战）或 null（允许通过）
 */
export function verdictToResponse(verdict: BotVerdict): NextResponse | null {
  if (verdict.action === "allow") return null;

  if (verdict.action === "block") {
    return NextResponse.json(
      { error: "FORBIDDEN" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (verdict.action === "challenge") {
    return NextResponse.json(
      { error: "TOO_MANY_REQUESTS", message: "Please verify you are human" },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": "60"
        }
      }
    );
  }

  // tarpit：返回模糊的 200，不透露被拦截
  return NextResponse.json(
    { status: "ok" },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

// ---------------------------------------------------------------------------
// 便捷函数：从 SignValidationResult 提取原因
// ---------------------------------------------------------------------------

/**
 * 将签名校验结果转换为检测理由字符串。
 * 仅供内部使用，不返回给客户端。
 */
export function signReason(result: SignValidationResult): string {
  return result.valid ? "SIGN_OK" : `INVALID_SIGN:${result.reason ?? "UNKNOWN"}`;
}