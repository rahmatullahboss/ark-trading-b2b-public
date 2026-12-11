export const SITE_MEDIA = {
  faviconIco: 'site-favicon.ico',
  faviconPng: 'site-favicon.png',
  heroBg: 'site-hero-bg.webp',
  heroConstructionSmall: 'hero-construction-640.webp',
  heroConstructionMedium: 'hero-construction-960.webp',
  heroConstruction: 'hero-construction-1024.webp',
  heroTrucksSmall: 'hero-trucks-640.webp',
  heroTrucksMedium: 'hero-trucks-960.webp',
  heroTrucks: 'hero-trucks-1024.webp',
  heroSedansSmall: 'hero-sedans-640.webp',
  heroSedansMedium: 'hero-sedans-960.webp',
  heroSedans: 'hero-sedans-1024.webp',
  logo: 'site-logo-600.webp',
  logoGolden: 'site-logo-golden-600.webp',
  featureInspection: 'feature-inspection.png',
  featureShipping: 'feature-shipping.png',
  featurePricing: 'feature-pricing.png',
  office: 'site-office.jpg',
  ownerChairman: 'site-owner-chairman.jpg',
  inspection1: 'site-inspection-1.jpg',
  inspection2: 'site-inspection-2.jpg',
  inspection3: 'site-inspection-3.jpg',
  inspection4: 'site-inspection-4.jpg',
  inspection5: 'site-inspection-5.jpg',
  categoryExcavator: 'site-category-excavator.webp',
  categoryTractor: 'site-category-tractor.webp',
  categoryTruck: 'site-category-truck.webp',
  categorySedan: 'site-category-sedan.webp',
} as const;

export type SiteMediaKey = keyof typeof SITE_MEDIA;

export function getSiteMediaUrl(key: SiteMediaKey): string {
  return `/api/upload/${SITE_MEDIA[key]}`;
}

const OPTIMIZED_SITE_MEDIA_URLS = new Map([
  ['/api/upload/hero-construction.png', getSiteMediaUrl('heroConstruction')],
  ['/api/upload/hero-trucks.png', getSiteMediaUrl('heroTrucks')],
  ['/api/upload/hero-sedans.png', getSiteMediaUrl('heroSedans')],
  ['/api/upload/site-logo.png', getSiteMediaUrl('logo')],
  ['/api/upload/site-logo-golden.png', getSiteMediaUrl('logoGolden')],
]);

export function normalizeSiteMediaUrl(url: string): string {
  return OPTIMIZED_SITE_MEDIA_URLS.get(url) ?? url;
}

const HERO_IMAGE_SRCSETS = new Map([
  [
    getSiteMediaUrl('heroConstruction'),
    `${getSiteMediaUrl('heroConstructionSmall')} 640w, ${getSiteMediaUrl('heroConstructionMedium')} 960w, ${getSiteMediaUrl('heroConstruction')} 1024w`,
  ],
  [
    getSiteMediaUrl('heroTrucks'),
    `${getSiteMediaUrl('heroTrucksSmall')} 640w, ${getSiteMediaUrl('heroTrucksMedium')} 960w, ${getSiteMediaUrl('heroTrucks')} 1024w`,
  ],
  [
    getSiteMediaUrl('heroSedans'),
    `${getSiteMediaUrl('heroSedansSmall')} 640w, ${getSiteMediaUrl('heroSedansMedium')} 960w, ${getSiteMediaUrl('heroSedans')} 1024w`,
  ],
]);

export function getHeroImageSrcset(url: string): string | undefined {
  return HERO_IMAGE_SRCSETS.get(normalizeSiteMediaUrl(url));
}

const OPTIMIZED_UPLOAD_PATHS = new Map(
  [...OPTIMIZED_SITE_MEDIA_URLS.entries()].map(([source, target]) => [
    source.toLowerCase(),
    target,
  ]),
);

const WEBP_UPLOAD_BASENAMES = new Set([
  '659749106_960054549701088_440526902975606049_n',
  '659778322_2123350331786110_1589211643999385636_n',
  '661030161_1709481277090517_2991214655034994637_n',
  '662077504_1428627058576480_3669844752397822430_n',
  '663353341_26276741038661875_5234667890133732364_n',
  '663583500_923171210505553_5626273216390606195_n',
  '663847226_1259714772986662_1856953271866955114_n',
  '664384247_734529472984453_39991717713445097_n',
  '664384466_1131752812424466_1374759685939285423_n',
  '664915606_1566110351122028_2831370767186629330_n',
  '664932648_1662615491595261_2163304671686939906_n',
  'feature-inspection',
  'feature-pricing',
  'feature-shipping',
  'inspection-1',
  'inspection-2',
  'inspection-3',
  'inspection-4',
  'inspection-5',
  'office',
  'owner-chairman',
  'shipment',
  'shipment2',
  'shipment3',
  'shipment4',
]);

export function getOptimizedUploadPath(pathname: string): string | null {
  const exactMatch = OPTIMIZED_UPLOAD_PATHS.get(pathname.toLowerCase());
  if (exactMatch) {
    return exactMatch;
  }

  const match = pathname.match(/^\/api\/upload\/([^/]+)\.(?:jpe?g|png)$/i);
  if (!match || !WEBP_UPLOAD_BASENAMES.has(match[1])) {
    return null;
  }

  return `/api/upload/${match[1]}.webp`;
}

export const featuredPhotos = [
  "659749106_960054549701088_440526902975606049_n.jpg",
  "659778322_2123350331786110_1589211643999385636_n.jpg",
  "661030161_1709481277090517_2991214655034994637_n.jpg",
  "662077504_1428627058576480_3669844752397822430_n.jpg",
  "663353341_26276741038661875_5234667890133732364_n.jpg",
  "663583500_923171210505553_5626273216390606195_n.jpg",
  "663847226_1259714772986662_1856953271866955114_n.jpg",
  "664384247_734529472984453_39991717713445097_n.jpg",
  "664915606_1566110351122028_2831370767186629330_n.jpg",
  "664932648_1662615491595261_2163304671686939906_n.jpg"
].map(f => `/api/upload/${f}`);
