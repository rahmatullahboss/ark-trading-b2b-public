import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getProductSitemapSlug } from '../../src/lib/sitemap';

const astroConfigSource = readFileSync(
  new URL('../../astro.config.mjs', import.meta.url),
  'utf8',
);
const dynamicSitemapSource = readFileSync(new URL('../../src/pages/dynamic-sitemap.xml.ts', import.meta.url), 'utf8');
const robotsSource = readFileSync(new URL('../../public/robots.txt', import.meta.url), 'utf8');

describe('sitemap helpers', () => {
  it('uses the stored product URL slug when present', () => {
    expect(getProductSitemapSlug({
      id: 'f14ac250-cad9-40ac-b6b6-3339a89d0e7a',
      url_slug: 'caterpillar-e110b-excavator-f14ac250',
      brand: 'Caterpillar',
      model: 'E110B',
      category: 'excavator',
    })).toBe('caterpillar-e110b-excavator-f14ac250');
  });

  it('builds a stable fallback slug instead of emitting undefined URLs', () => {
    expect(getProductSitemapSlug({
      id: 'f14ac250-cad9-40ac-b6b6-3339a89d0e7a',
      url_slug: null,
      brand: 'Caterpillar',
      model: 'E110B',
      category: 'excavator',
    })).toBe('caterpillar-e110b-excavator-f14ac250');
  });

  it('excludes legacy redirect-only product listings from the generated static sitemap', () => {
    expect(astroConfigSource).toContain("pathname !== '/products/'");
    expect(astroConfigSource).toContain("pathname !== '/en/products/'");
  });

  it('includes every public indexable inventory status in the dynamic sitemap', () => {
    expect(dynamicSitemapSource).toContain(
      "COALESCE(status, 'in_stock') IN ('in_stock', 'new', 'sold_out', 'coming_soon')",
    );
  });

  it('keeps static pages in the generated sitemap and advertises only the sitemap index', () => {
    expect(dynamicSitemapSource).not.toContain('STATIC_PAGES');
    expect(robotsSource).toContain('Sitemap: https://arktrading.co.jp/sitemap-index.xml');
    expect(robotsSource).not.toContain('Sitemap: https://arktrading.co.jp/dynamic-sitemap.xml');
  });
});

it('excludes default-locale redirect aliases while retaining canonical routes', () => {
  const filter = astroConfigSource.match(/filter:\s*\(page\)\s*=>\s*\{([\s\S]*?)\n\s*\},/)?.[1];
  expect(filter).toBeTruthy();
  const accepts = new Function('page', filter!) as (url: string) => boolean;
  for (const path of ['/ja/machine-guide/', '/ja/machine-guide/example/', '/products/', '/en/products/']) {
    expect(accepts('https://arktrading.co.jp' + path)).toBe(false);
  }
  for (const path of ['/', '/en/', '/machine-guide/', '/en/machine-guide/', '/inventory/']) {
    expect(accepts('https://arktrading.co.jp' + path)).toBe(true);
  }
});
