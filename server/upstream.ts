/** Upstream HTTP helpers — fetch-based so the same code runs on Node and Workers. */

export const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

export const WEB_HOST =
  (typeof process !== 'undefined' && (process.env.COPYMANGA_WEB_HOST || process.env.VITE_WEB_HOST)) ||
  'https://www.mangacopy.com';
export const API_HOST =
  (typeof process !== 'undefined' && (process.env.COPYMANGA_API_HOST || process.env.VITE_API_HOST)) ||
  'https://api.mangacopy.com';
export const MOBILE_UA = 'COPY/3.0.0';

const TIMEOUT_MS = 15_000;

function withTimeout(): AbortSignal {
  return AbortSignal.timeout(TIMEOUT_MS);
}

const CF_WORKER_SUBREQUEST_IP = '2a06:98c0:3600::103';

/**
 * Forward the incoming client IP when running on Cloudflare Workers.
 * Without an explicit `X-Forwarded-For`, Workers subrequests send the shared
 * synthetic IPv6 `2a06:98c0:3600::103`, which CopyManga rejects with "error".
 */
export function forwardedHeaders(clientIp?: string): Record<string, string> {
  const ip = clientIp?.trim();
  if (!ip || ip === 'unknown' || ip === CF_WORKER_SUBREQUEST_IP) return {};
  return { 'X-Forwarded-For': ip };
}

function webHeaders(
  token?: string,
  extra: Record<string, string> = {},
  clientIp?: string
): Record<string, string> {
  return {
    'User-Agent': USER_AGENT,
    dnts: '9',
    platform: '2',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
    ...forwardedHeaders(clientIp),
    ...(token ? { Cookie: `token=${token}; webp=1`, Authorization: `Token ${token}` } : {}),
    ...extra
  };
}

export function mobileHeaders(token?: string, clientIp?: string): Record<string, string> {
  return {
    webp: '1',
    region: '1',
    'User-Agent': MOBILE_UA,
    version: '3.0.9',
    source: 'copyApp',
    referer: 'com.copymanga.app-3.0.0',
    accept: 'application/json',
    ...forwardedHeaders(clientIp),
    ...(token ? { Authorization: `Token ${token}` } : {})
  };
}

/** Fetch an HTML page from the web host, preserving the HTTP status code. */
export async function fetchHtmlPage(
  path: string,
  token?: string,
  clientIp?: string
): Promise<{ status: number; html: string }> {
  const res = await fetch(`${WEB_HOST}${path}`, {
    headers: webHeaders(
      token,
      {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      },
      clientIp
    ),
    redirect: 'follow',
    signal: withTimeout(),
    cache: 'no-store'
  });
  return { status: res.status, html: await res.text() };
}

/** Fetch an HTML page body from the web host. */
export async function fetchHtml(path: string, token?: string, clientIp?: string): Promise<string> {
  return (await fetchHtmlPage(path, token, clientIp)).html;
}

/** Fetch raw text (used by the chapter catalog endpoint). */
export async function fetchText(
  url: string,
  headers: Record<string, string>
): Promise<{ status: number; text: string }> {
  const res = await fetch(url, {
    headers,
    redirect: 'follow',
    signal: withTimeout(),
    cache: 'no-store'
  });
  return { status: res.status, text: await res.text() };
}

/** JSON helper that tolerates malformed bodies. */
export async function fetchJson<T>(
  url: string,
  headers: Record<string, string>
): Promise<{ status: number; data: T | null }> {
  const { status, text } = await fetchText(url, headers);
  try {
    return { status, data: JSON.parse(text) as T };
  } catch {
    return { status, data: null };
  }
}
