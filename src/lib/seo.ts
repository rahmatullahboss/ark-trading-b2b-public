import { SITE_DOMAIN } from './config';
import { stripHtml } from './sanitize';

const BRAND_SUFFIX = 'Ark Trading LLC';
const DEFAULT_DESCRIPTION = 'Premium Japanese heavy machinery, vehicles, auction sourcing, inspection, and export support from Japan.';

function normalizePath(path: string): string {
  const [pathname] = path.split(/[?#]/);
  if (!pathname || pathname === '/') return '/';

  const withLeadingSlash = (typeof pathname === 'string' && pathname.startsWith('/')) ? pathname : `/${pathname}`;
  if (withLeadingSlash.endsWith('/')) return withLeadingSlash;
  if (withLeadingSlash.includes('.')) return withLeadingSlash;

  return `${withLeadingSlash}/`;
}

export function getCanonicalPath(path?: string): string {
  return normalizePath(path || '/');
}

export function hasExplicitBreadcrumbSchema(pathname: string): boolean {
  const segments = getCanonicalPath(pathname).split('/').filter(Boolean);
  if (segments[0] === 'en') segments.shift();

  if ((segments[0] === 'blog' || segments[0] === 'export' || segments[0] === 'machine-guide') && segments.length === 2) return true;
  if (segments[0] !== 'inventory') return false;
  if (segments.length === 2) return segments[1] !== 'brands';
  return segments.length === 3 && segments[1] === 'brands';
}

export function getAbsoluteUrl(path: string): string {
  if (!path) return SITE_DOMAIN;
  if (/^https?:\/\//i.test(path)) return path;

  return new URL(getCanonicalPath(path), SITE_DOMAIN).toString();
}

export function formatMetaTitle(title: string): string {
  if (!title) return BRAND_SUFFIX;
  if (/ark trading/i.test(title)) return title;
  return `${title} | ${BRAND_SUFFIX}`;
}

export function getSeoDescription(text?: string, fallback: string = DEFAULT_DESCRIPTION, maxLength = 160): string {
  const plain = stripHtml(text || '').trim() || fallback;
  if (plain.length <= maxLength) return plain;

  const truncated = plain.slice(0, maxLength + 1);
  const safeCut = truncated.lastIndexOf(' ');
  return `${(safeCut > 80 ? truncated.slice(0, safeCut) : truncated.slice(0, maxLength)).trim()}...`;
}

export function inventoryMetaDescription(name: string, product: { brand?: string; model?: string; status?: string; refNumber?: string }, locale: 'ja' | 'en'): string {
  const label = stripHtml(name).trim();
  const identity = [product.brand, product.model].map(value => stripHtml(value || '').trim()).filter(Boolean).join(' ');
  const normalizedLabel = label.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const normalizedIdentity = identity.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const prefix = [label, identity && !normalizedLabel.includes(normalizedIdentity) ? identity : '', product.refNumber ? `Ref: ${product.refNumber}` : ''].filter(Boolean).join(' — ');
  const status = product.status?.trim().toLowerCase();
  const suffix = locale === 'ja'
    ? status === 'sold_out' ? '売切れ。類似在庫についてお問い合わせください。'
      : status === 'coming_soon' ? '近日入荷予定。入荷時期・詳細はお問い合わせください。'
      : '仕様・状態・在庫状況・日本からの輸出についてお問い合わせください。'
    : status === 'sold_out' ? 'Sold out. Contact Ark Trading for similar inventory.'
      : status === 'coming_soon' ? 'Coming soon. Enquire about arrival and details.'
      : 'Enquire about specifications, condition, availability and export from Japan.';
  // Keep the availability wording ahead of lengthy product identity strings.
  return getSeoDescription(`${suffix} ${prefix}`, suffix);
}

export function getLocaleAlternates(path: string): Array<{ hrefLang: string; href: string }> {
  const normalized = getCanonicalPath(path);
  const jaPath = normalized === '/en/' ? '/' : (typeof normalized === 'string' && normalized.startsWith('/en/')) ? normalized.replace(/^\/en/, '') : normalized;
  const enPath = normalized === '/' ? '/en/' : (typeof normalized === 'string' && normalized.startsWith('/en/')) ? normalized : `/en${normalized}`;

  return [
    { hrefLang: 'ja-JP', href: getAbsoluteUrl(jaPath) },
    { hrefLang: 'en-US', href: getAbsoluteUrl(enPath) },
    { hrefLang: 'x-default', href: getAbsoluteUrl(jaPath) },
  ];
}

export function resolveOgImage(path?: string, fallbackPath: string = '/api/upload/site-logo-golden-600.webp'): string {
  return getAbsoluteUrl(path || fallbackPath);
}
