/**
 * HoneypotLink - 蜜罐隐藏链接组件
 *
 * 在页面中渲染一个对正常用户不可见的隐藏 <a> 标签，指向蜜罐 URL。
 * 正常用户看不见也不会点击；爬虫抓取页面后会遍历所有 <a> 标签并访问，
 * 一旦访问即被 100% 判定为自动化爬虫。
 *
 * 用法：在页面布局中渲染 <HoneypotLink /> 即可。
 *
 * 安全设计：
 * - 仅在客户端生成蜜罐 URL，SSR 时不渲染，避免服务端 HTML 被抓取时泄露蜜罐路径
 * - 使用多重 CSS 隐藏（display:none + visibility:hidden + opacity:0 + 尺寸为0）
 * - 设置 aria-hidden 和 tabIndex=-1，确保辅助技术和键盘导航都不会触及
 * - data-honeypot 属性方便前端测试和审计识别
 */

import { generateHoneypotUrl } from "@/lib/anti-bot/honeypot";
import { useEffect, useState } from "react";

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 蜜罐链接的 CSS 样式：多重隐藏，确保正常用户完全不可见 */
const HONEYPOT_STYLE: React.CSSProperties = {
  display: "none",
  visibility: "hidden",
  opacity: 0,
  width: 0,
  height: 0,
  position: "absolute",
  pointerEvents: "none"
} as const;

// ---------------------------------------------------------------------------
// 组件
// ---------------------------------------------------------------------------

/**
 * 蜜罐隐藏链接组件。
 *
 * 在客户端首次渲染后生成唯一的蜜罐 URL，并渲染一个完全不可见的
 * <a> 标签。正常用户不会与之交互，爬虫遍历页面链接时访问将触发封禁。
 *
 * @returns React 元素（客户端渲染时为隐藏链接，SSR 时为 null）
 */
export function HoneypotLink() {
  const [honeypotUrl, setHoneypotUrl] = useState<string | null>(null);

  useEffect(() => {
    // 仅在浏览器端生成蜜罐 URL，避免 SSR HTML 泄露蜜罐路径
    setHoneypotUrl(generateHoneypotUrl());
  }, []);

  if (!honeypotUrl) return null;

  return (
    <a
      href={honeypotUrl}
      style={HONEYPOT_STYLE}
      aria-hidden="true"
      tabIndex={-1}
      data-honeypot="true"
    >
      继续
    </a>
  );
}