import { SITE_DOMAIN } from './config';

const LOCAL_ORIGIN_PATTERNS = [
  /^http:\/\/localhost(?::\d+)?$/i,
  /^http:\/\/127\.0\.0\.1(?::\d+)?$/i,
];
const WORKERS_DEV_ORIGIN_PATTERNS = [
  /^https:\/\/[-a-z0-9]+(?:\.[-a-z0-9]+)?\.workers\.dev$/i,
];

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/$/, '');
}

function buildAllowedSiteOrigins(siteDomain: string): Set<string> {
  const normalized = normalizeOrigin(siteDomain);
  const allowed = new Set([normalized]);

  try {
    const url = new URL(normalized);
    if (url.hostname.startsWith('www.')) {
      allowed.add(`${url.protocol}//${url.hostname.replace(/^www\./, '')}`);
    } else {
      allowed.add(`${url.protocol}//www.${url.hostname}`);
    }
  } catch {
    // Ignore malformed site domain and keep the primary configured origin.
  }

  return allowed;
}

const ALLOWED_SITE_ORIGINS = buildAllowedSiteOrigins(SITE_DOMAIN);

export function getClientIp(headers: Headers): string {
  const cfIp = headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();

  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown';

  return 'unknown';
}

export function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false;

  const normalized = normalizeOrigin(origin);
  if (ALLOWED_SITE_ORIGINS.has(normalized)) return true;
  if (WORKERS_DEV_ORIGIN_PATTERNS.some((pattern) => pattern.test(normalized))) return true;

  return LOCAL_ORIGIN_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function getCorsOrigin(origin: string | null): string {
  return isAllowedOrigin(origin) && origin ? origin : SITE_DOMAIN;
}

export function isMutatingMethod(method: string): boolean {
  return !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());
}

export function parseAllowList(value?: string): Set<string> {
  if (!value) return new Set();

  return new Set(
    value
      .split(/[\s,]+/)
      .map((item) => item.trim())
      .filter(Boolean),
  );
}

export function isIpAllowed(ip: string, allowListValue?: string): boolean {
  const allowList = parseAllowList(allowListValue);
  if (allowList.size === 0) {
    console.warn('[SECURITY] ADMIN_ALLOWED_IPS is not configured — denying all admin access. Set this env var to allow admin IPs.');
    return false;
  }
  return allowList.has(ip);
}

export function isAdminApiRequest(pathname: string, method: string): boolean {
  const normalizedMethod = method.toUpperCase();

  if (normalizedMethod === 'OPTIONS') return false;
  if (pathname.startsWith('/api/auth')) return true;
  if (pathname.startsWith('/api/settings/admin')) return true;
  if (pathname.startsWith('/api/marketing/admin')) return true;
  if (pathname.startsWith('/api/analytics/admin')) return true;

  if (pathname.startsWith('/api/upload/admin')) return true;
  if (pathname.startsWith('/api/upload')) return normalizedMethod !== 'GET';

  if (pathname.startsWith('/api/products')) return normalizedMethod !== 'GET';

  if (pathname.startsWith('/api/blog/admin')) return true;
  if (pathname.startsWith('/api/blog')) return normalizedMethod !== 'GET';

  if (pathname.startsWith('/api/gallery/admin')) return true;
  if (pathname.startsWith('/api/gallery')) return normalizedMethod !== 'GET';

  if (pathname === '/api/inquiries/inbound/brevo') return false;
  if (pathname.startsWith('/api/inquiries')) {
    return !(pathname === '/api/inquiries' && normalizedMethod === 'POST');
  }

  if (pathname.startsWith('/api/partners/admin')) return true;
  if (pathname.startsWith('/api/partners')) {
    return normalizedMethod !== 'GET' || pathname !== '/api/partners';
  }

  if (pathname.startsWith('/api/subscribers/admin')) return true;
  if (pathname.startsWith('/api/subscribers')) {
    const isPublicSubscribe = pathname === '/api/subscribers' && normalizedMethod === 'POST';
    const isPublicUnsubscribe =
      pathname.startsWith('/api/subscribers/unsubscribe/') && normalizedMethod === 'GET';
    return !isPublicSubscribe && !isPublicUnsubscribe;
  }

  if (pathname.startsWith('/api/yards')) return normalizedMethod !== 'GET';
  return false;
}

export function buildContentSecurityPolicy(): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline'",
    "connect-src 'self' https://challenges.cloudflare.com https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com",
    "frame-src https://challenges.cloudflare.com https://www.googletagmanager.com",
    "worker-src 'self' blob:",
    'upgrade-insecure-requests',
  ].join('; ');
}

export function applySecurityHeaders(headers: Headers): void {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  headers.set('X-XSS-Protection', '1; mode=block');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), geolocation=(), microphone=(), payment=(), usb=()');
  headers.set('X-Permitted-Cross-Domain-Policies', 'none');
  headers.set('Content-Security-Policy', buildContentSecurityPolicy());
}

type TurnstileVerificationResponse = {
  success: boolean;
  'error-codes'?: string[];
};

export async function verifyTurnstile(
  secretKey: string | undefined,
  token: string | undefined,
  remoteIp: string,
): Promise<{ ok: boolean; message?: string }> {
  if (!secretKey) {
    console.warn('[Turnstile] TURNSTILE_SECRET_KEY is not configured — rejecting verification.');
    return { ok: false, message: 'Security verification is not configured.' };
  }

  if (!token) {
    return { ok: false, message: 'Security verification is required.' };
  }

  try {
    const body = new URLSearchParams({
      secret: secretKey,
      response: token,
      remoteip: remoteIp,
    });

    const response = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });

    if (!response.ok) {
      return { ok: false, message: 'Security verification failed. Please try again.' };
    }

    const result = (await response.json()) as TurnstileVerificationResponse;

    if (!result.success) {
      return { ok: false, message: 'Security verification failed. Please retry the challenge.' };
    }

    return { ok: true };
  } catch (error) {
    console.error('[Turnstile] Verification failed:', error);
    return { ok: false, message: 'Security verification failed. Please try again.' };
  }
}
