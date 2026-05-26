import type { Cookie, LaunchOptions } from "playwright";
import { isRecord } from "./guards.js";

/** 将环境变量中的代理 URL 转换为 Playwright 可识别的代理配置。 */
export function parseProxy(proxyUrl: string | undefined): LaunchOptions["proxy"] | undefined {
  if (!proxyUrl) {
    return undefined;
  }

  const url = new URL(proxyUrl);
  const server = `${url.protocol}//${url.host}`;
  return {
    server,
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined
  };
}

/** 屏蔽代理凭据后再用于日志输出，防止用户名和密码泄露。 */
export function maskProxyCredentials(proxyUrl: string): string {
  try {
    const url = new URL(proxyUrl);
    if (url.username) {
      url.username = "***";
    }
    if (url.password) {
      url.password = "***";
    }
    return url.toString();
  } catch {
    return proxyUrl;
  }
}

/** 创建 cookie 浅拷贝，避免浏览器会话意外改写实例持有的数组内容。 */
export function cloneCookies(cookies: readonly Cookie[]): Cookie[] {
  return cookies.map((cookie) => ({ ...cookie }));
}

/** 清洗外部或浏览器返回的 cookie，过滤无法用于 Playwright 的条目。 */
export function normalizeCookies(cookies: readonly unknown[]): Cookie[] {
  return cookies
    .map((cookie) => normalizeCookie(cookie))
    .filter((cookie): cookie is Cookie => cookie !== null);
}

/** 将一条结构未知的 cookie 转为带有可靠默认值的 Playwright Cookie。 */
function normalizeCookie(raw: unknown): Cookie | null {
  if (!isRecord(raw) || typeof raw.name !== "string" || typeof raw.value !== "string") {
    return null;
  }

  return {
    name: raw.name,
    value: raw.value,
    domain: typeof raw.domain === "string" ? raw.domain : ".xiaohongshu.com",
    path: typeof raw.path === "string" ? raw.path : "/",
    expires: normalizeExpires(raw.expires),
    httpOnly: Boolean(raw.httpOnly),
    secure: Boolean(raw.secure),
    sameSite: normalizeSameSite(raw.sameSite)
  };
}

/** 会话型 cookie 用 `-1` 表示无固定过期时间。 */
function normalizeExpires(value: unknown): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return -1;
  }
  return value > 0 ? value : -1;
}

/** 对缺失或未知的 SameSite 值采用浏览器兼容性更好的默认值。 */
function normalizeSameSite(value: unknown): "Strict" | "Lax" | "None" {
  if (value === "Strict" || value === "Lax" || value === "None") {
    return value;
  }
  return "Lax";
}
