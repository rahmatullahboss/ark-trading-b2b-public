import { SITE_DOMAIN } from './config';
import { normalizeProductSlugToken } from './productSlug';

const SKIP_PATH_PREFIXES = ['/api', '/admin', '/_astro', '/assets'];
const PUBLIC_FILE_PATH = /\/[^/]+\.[a-z0-9]{2,8}$/i;
const TRACKING_PARAM_PREFIXES = ['utm_'];
const NON_CONTENT_PARAMS = new Set([
  'fbclid',
  'gclid',
  'gbraid',
  'wbraid',
  'mc_cid',
  'mc_eid',
  'ref',
  'source',
  'v',
]);
// Category is a functional inquiry subject, not tracking noise.
const CONTACT_NON_CONTENT_PARAMS = new Set(['brand']);
const BRAND_CANONICAL_SLUGS: Record<string, string> = {
  cat: 'caterpillar',
};

// Canonical category landing-page slugs. These keep old WordPress/query URLs
// from becoming redirect chains or alternate-canonical duplicates in Google.
const CATEGORY_CANONICAL_SLUGS: Record<string, string> = {
  excavator: 'excavators',
  excavators: 'excavators',
  mini_excavator: 'mini-excavators',
  'mini-excavator': 'mini-excavators',
  'mini excavator': 'mini-excavators',
  wheel_loader: 'wheel-loaders',
  'wheel-loader': 'wheel-loaders',
  'wheel loaders': 'wheel-loaders',
  'wheel loader': 'wheel-loaders',
  forklift: 'forklifts',
  forklifts: 'forklifts',
  tractor: 'tractors',
  tractors: 'tractors',
  dump_truck: 'trucks',
  'dump-truck': 'trucks',
  commercial_trucks: 'trucks',
  'commercial-trucks': 'trucks',
  truck: 'trucks',
  trucks: 'trucks',
  generator: 'generators',
  generators: 'generators',
  used_car: 'vehicles',
  'used-car': 'vehicles',
  passenger_vehicles: 'vehicles',
  'passenger-vehicles': 'vehicles',
  vehicle: 'vehicles',
  vehicles: 'vehicles',
};

function isSkippedPath(pathname: string): boolean {
  return (
    pathname === '/' ||
    PUBLIC_FILE_PATH.test(pathname) ||
    SKIP_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  );
}

function isContactPath(pathname: string): boolean {
  return pathname === '/contact/' || pathname === '/en/contact/';
}

function isBadInventoryPlaceholder(pathname: string): boolean {
  return pathname === '/inventory/undefined/' || pathname === '/en/inventory/undefined/';
}

function isLegacyProductDetailPath(pathname: string): boolean {
  return /^\/(en\/)?products\/[^/]+\/?$/.test(pathname);
}

function isLegacyInventoryUuidPath(pathname: string): boolean {
  return /^\/(en\/)?inventory\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/?$/i.test(pathname);
}

function isDbResolvedLegacyDetailPath(pathname: string): boolean {
  return isLegacyProductDetailPath(pathname) || isLegacyInventoryUuidPath(pathname);
}

function normalizeCategoryKey(value: string): string {
  return decodeURIComponent(value)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/_/g, '_');
}

function getCanonicalCategorySlug(value: string | null | undefined): string | null {
  if (!value) return null;
  const decoded = normalizeCategoryKey(value);
  const dashKey = decoded.replace(/\s+/g, '-').replace(/_/g, '-');
  const underscoreKey = decoded.replace(/\s+/g, '_').replace(/-/g, '_');

  return (
    CATEGORY_CANONICAL_SLUGS[decoded] ||
    CATEGORY_CANONICAL_SLUGS[dashKey] ||
    CATEGORY_CANONICAL_SLUGS[underscoreKey] ||
    null
  );
}

function stripParams(url: URL, shouldStrip: (key: string) => boolean): boolean {
  let changed = false;
  for (const key of Array.from(url.searchParams.keys())) {
    if (shouldStrip(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  return changed;
}

function redirectLegacyJapaneseMachineGuide(url: URL): boolean {
  const match = url.pathname.match(/^\/ja\/machine-guide(\/.*)?$/);
  if (!match) return false;

  const suffix = match[1] || '/';
  url.pathname = `/machine-guide${suffix}`;
  return true;
}

function redirectOldProductsPath(url: URL): boolean {
  const match = url.pathname.match(/^\/(en\/)?products\/?$/);
  if (!match) return false;

  const localePrefix = match[1] ? '/en' : '';
  const categorySlug = getCanonicalCategorySlug(
    url.searchParams.get('cat') || url.searchParams.get('category'),
  );

  url.pathname = categorySlug
    ? `${localePrefix}/inventory/${categorySlug}/`
    : `${localePrefix}/inventory/`;
  url.search = '';
  return true;
}

function redirectOldCategoryPath(url: URL): boolean {
  const match = url.pathname.match(/^\/(en\/)?category\/([^/]+)\/?$/);
  if (!match) return false;

  const localePrefix = match[1] ? '/en' : '';
  const categorySlug = getCanonicalCategorySlug(match[2]);
  if (!categorySlug) return false;

  url.pathname = `${localePrefix}/inventory/${categorySlug}/`;
  url.search = '';
  return true;
}

function redirectBrandAlias(url: URL): boolean {
  const match = url.pathname.match(/^\/(en\/)?inventory\/brands\/([^/]+)\/?$/);
  if (!match) return false;

  const localePrefix = match[1] ? '/en' : '';
  const incomingSlug = decodeURIComponent(match[2]);
  const normalizedSlug = normalizeProductSlugToken(incomingSlug);
  const canonicalSlug = BRAND_CANONICAL_SLUGS[normalizedSlug] || normalizedSlug;
  if (!canonicalSlug || canonicalSlug === incomingSlug) return false;

  url.pathname = `${localePrefix}/inventory/brands/${canonicalSlug}/`;
  url.search = '';
  return true;
}

function redirectInventoryCategoryAlias(url: URL): boolean {
  const detailMatch = url.pathname.match(/^\/(en\/)?inventory\/([^/]+)\/?$/);
  if (detailMatch) {
    const localePrefix = detailMatch[1] ? '/en' : '';
    const incomingSlug = decodeURIComponent(detailMatch[2]).trim().toLowerCase();
    const canonicalSlug = getCanonicalCategorySlug(incomingSlug);

    if (canonicalSlug && canonicalSlug !== incomingSlug) {
      url.pathname = `${localePrefix}/inventory/${canonicalSlug}/`;
      url.search = '';
      return true;
    }
  }

  const indexMatch = url.pathname.match(/^\/(en\/)?inventory\/?$/);
  if (!indexMatch) return false;

  const categorySlug = getCanonicalCategorySlug(
    url.searchParams.get('cat') || url.searchParams.get('category'),
  );
  if (!categorySlug) return false;

  const hasOtherContentFilters = ['brand', 'search'].some((key) => url.searchParams.has(key));
  if (hasOtherContentFilters) return false;

  const localePrefix = indexMatch[1] ? '/en' : '';
  url.pathname = `${localePrefix}/inventory/${categorySlug}/`;
  url.search = '';
  return true;
}

export function getCanonicalRedirectUrl(inputUrl: string, siteDomain = SITE_DOMAIN): string | null {
  const url = new URL(inputUrl);
  const canonical = new URL(siteDomain);
  const canonicalHost = canonical.hostname;
  const wwwHost = `www.${canonicalHost}`;
  let changed = false;

  if (url.hostname === canonicalHost || url.hostname === wwwHost) {
    if (url.protocol !== canonical.protocol) {
      url.protocol = canonical.protocol;
      changed = true;
    }

    if (url.hostname === wwwHost) {
      url.hostname = canonicalHost;
      changed = true;
    }
  }

  if (
    !isSkippedPath(url.pathname) &&
    !isDbResolvedLegacyDetailPath(url.pathname) &&
    !url.pathname.endsWith('/')
  ) {
    url.pathname = `${url.pathname}/`;
    changed = true;
  }

  if (isBadInventoryPlaceholder(url.pathname)) {
    url.pathname = url.pathname.startsWith('/en/') ? '/en/inventory/' : '/inventory/';
    url.search = '';
    changed = true;
  }

  changed = redirectLegacyJapaneseMachineGuide(url) || changed;
  changed = redirectOldCategoryPath(url) || changed;
  changed = redirectOldProductsPath(url) || changed;
  changed = redirectBrandAlias(url) || changed;
  changed = redirectInventoryCategoryAlias(url) || changed;

  if (!isSkippedPath(url.pathname) && !isDbResolvedLegacyDetailPath(url.pathname)) {
    changed = stripParams(url, (key) => (
      NON_CONTENT_PARAMS.has(key) ||
      TRACKING_PARAM_PREFIXES.some((prefix) => key.toLowerCase().startsWith(prefix))
    )) || changed;

    if (isContactPath(url.pathname)) {
      changed = stripParams(url, (key) => CONTACT_NON_CONTENT_PARAMS.has(key)) || changed;
    }
  }

  return changed ? url.toString() : null;
}
