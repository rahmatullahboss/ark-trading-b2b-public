import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as siteMedia from '../../src/lib/siteMedia';

const baseLayoutSource = readFileSync(
  new URL('../../src/layouts/BaseLayout.astro', import.meta.url),
  'utf8',
);
const analyticsSource = readFileSync(
  new URL('../../src/components/Analytics.astro', import.meta.url),
  'utf8',
);
const homePageSource = readFileSync(
  new URL('../../src/pages/index.astro', import.meta.url),
  'utf8',
);
const homePageEnSource = readFileSync(
  new URL('../../src/pages/en/index.astro', import.meta.url),
  'utf8',
);
const fontsStylesheetUrl = new URL('../../src/styles/fonts.css', import.meta.url);

describe('public page performance regressions', () => {
  it('only rewrites upload URLs when a matching WebP object is known to exist', () => {
    const getOptimizedUploadPath = (siteMedia as Record<string, unknown>).getOptimizedUploadPath;

    expect(getOptimizedUploadPath).toBeTypeOf('function');
    expect((getOptimizedUploadPath as (path: string) => string | null)(
      '/api/upload/659778322_2123350331786110_1589211643999385636_n.jpg',
    )).toBe('/api/upload/659778322_2123350331786110_1589211643999385636_n.webp');
    expect((getOptimizedUploadPath as (path: string) => string | null)(
      '/api/upload/hero-construction.png',
    )).toBe('/api/upload/hero-construction-1024.webp');
    expect((getOptimizedUploadPath as (path: string) => string | null)(
      '/api/upload/site-logo.png',
    )).toBe('/api/upload/site-logo-600.webp');
  });

  it('does not ship monolithic Japanese webfonts on every public page', () => {
    expect(baseLayoutSource).not.toContain('@fontsource/noto-sans-jp/japanese-');
    expect(baseLayoutSource).not.toContain('noto-sans-jp-latin-400-normal.woff2');
    expect(baseLayoutSource).not.toContain("import '@fontsource-variable/inter'");
    expect(existsSync(fontsStylesheetUrl)).toBe(true);

    if (existsSync(fontsStylesheetUrl)) {
      const fontsSource = readFileSync(fontsStylesheetUrl, 'utf8');
      expect(fontsSource).toContain('inter-latin-wght-normal.woff2');
      expect(fontsSource).not.toMatch(/cyrillic|greek|vietnamese|latin-ext/);
    }
  });

  it('defers analytics network activity until after the initial page load', () => {
    expect(analyticsSource).toContain("window.addEventListener('load'");
    expect(analyticsSource).toContain('requestIdleCallback');
    expect(analyticsSource).toContain('15000');
    expect(analyticsSource).not.toContain('<script is:inline async src={`https://www.googletagmanager.com/gtag/js');
  });

  it('uses static Astro components for the global header and contact buttons', () => {
    expect(baseLayoutSource).toContain("import Header from '../components/Header.astro'");
    expect(baseLayoutSource).toContain("import FloatingContact from '../components/FloatingContact.astro'");
    expect(baseLayoutSource).not.toMatch(/<(?:Header|DarkHeader|FloatingContact)\s+client:/);
  });

  it('uses optimized site media for the LCP hero and logo assets', () => {
    expect(siteMedia.SITE_MEDIA.heroConstruction).toBe('hero-construction-1024.webp');
    expect(siteMedia.SITE_MEDIA.heroTrucks).toBe('hero-trucks-1024.webp');
    expect(siteMedia.SITE_MEDIA.heroSedans).toBe('hero-sedans-1024.webp');
    expect(siteMedia.SITE_MEDIA.logo).toBe('site-logo-600.webp');
    expect(siteMedia.SITE_MEDIA.logoGolden).toBe('site-logo-golden-600.webp');

    expect(JSON.stringify(siteMedia.SITE_MEDIA)).not.toMatch(/hero-(?:construction|trucks|sedans)\.png/);
    expect(JSON.stringify(siteMedia.SITE_MEDIA)).not.toMatch(/site-logo(?:-golden)?\.png/);
  });

  it('normalizes old database image settings to optimized upload URLs', () => {
    const normalizeSiteMediaUrl = (siteMedia as Record<string, unknown>).normalizeSiteMediaUrl;

    expect(normalizeSiteMediaUrl).toBeTypeOf('function');
    expect((normalizeSiteMediaUrl as (url: string) => string)('/api/upload/hero-construction.png')).toBe(
      '/api/upload/hero-construction-1024.webp',
    );
    expect((normalizeSiteMediaUrl as (url: string) => string)('/api/upload/site-logo-golden.png')).toBe(
      '/api/upload/site-logo-golden-600.webp',
    );
    expect((normalizeSiteMediaUrl as (url: string) => string)('/api/upload/custom.webp')).toBe(
      '/api/upload/custom.webp',
    );
  });

  it('renders responsive hero images and defers non-active carousel slides', () => {
    for (const source of [homePageSource, homePageEnSource]) {
      expect(source).toContain('getHeroImageSrcset');
      expect(source).toContain('data-src={index === 0 ? undefined : src}');
      expect(source).toContain('hydrateDeferredHeroImages');
      expect(source).toContain("const heroImageSizes = '(max-width: 768px) 100vw, 55vw'");
      expect(source).toContain('sizes={heroImageSizes}');
      expect(source).not.toContain('requestIdleCallback(hydrateDeferredHeroImages');
    }
  });
});
