import { describe, expect, it, vi } from 'vitest';
import { getCanonicalRedirectUrl } from '../../src/lib/canonicalRedirect';
import { getPaginatedProducts } from '../../src/lib/db';
import * as sitemapHelpers from '../../src/lib/sitemap';

describe('brand indexing hygiene', () => {
  it('normalizes and deduplicates brand values before sitemap URL generation', () => {
    const getBrandSitemapSlugs = (sitemapHelpers as typeof sitemapHelpers & {
      getBrandSitemapSlugs?: (brands: string[]) => string[];
    }).getBrandSitemapSlugs;

    expect(getBrandSitemapSlugs).toBeTypeOf('function');
    expect(getBrandSitemapSlugs?.([
      'Komatsu',
      ' Komatsu ',
      'YANMAR ',
      'New Holland',
      'CAT',
      'Caterpillar',
    ])).toEqual(['komatsu', 'yanmar', 'new-holland', 'caterpillar']);
  });

  it('redirects dirty brand aliases to one canonical brand URL', () => {
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/inventory/brands/komatsu-/')).toBe(
      'https://arktrading.co.jp/inventory/brands/komatsu/',
    );
    expect(getCanonicalRedirectUrl('https://arktrading.co.jp/en/inventory/brands/YANMAR--/')).toBe(
      'https://arktrading.co.jp/en/inventory/brands/yanmar/',
    );
  });
  it('matches legacy brand values despite surrounding whitespace and case', async () => {
    const sql: string[] = [];
    const db = {
      prepare: vi.fn((statement: string) => {
        sql.push(statement);
        return {
          bind: vi.fn(() => ({
            all: vi.fn(async () => ({ results: [] })),
            first: vi.fn(async () => ({ total: 0 })),
          })),
        };
      }),
    };

    await getPaginatedProducts(db as any, { brand: 'Komatsu', limit: 24 });

    expect(sql.some((statement) =>
      statement.includes('LOWER(TRIM(brand)) = LOWER(TRIM(?))')
    )).toBe(true);
  });
});

import { readFileSync } from 'node:fs';

const dynamicSitemapSource = readFileSync(
  new URL('../../src/pages/dynamic-sitemap.xml.ts', import.meta.url),
  'utf8',
);
const robotsSource = readFileSync(
  new URL('../../public/robots.txt', import.meta.url),
  'utf8',
);
const jaBrandPageSource = readFileSync(
  new URL('../../src/pages/inventory/brands/[brand]/index.astro', import.meta.url),
  'utf8',
);
const enBrandPageSource = readFileSync(
  new URL('../../src/pages/en/inventory/brands/[brand]/index.astro', import.meta.url),
  'utf8',
);

it('uses normalized brand slugs in the dynamic sitemap', () => {
  expect(dynamicSitemapSource).toContain('getBrandSitemapSlugs');
  expect(dynamicSitemapSource).not.toContain("brand.toLowerCase().replace(/\\s+/g, '-')");
});

it('advertises only the sitemap index in robots.txt', () => {
  const sitemapLines = robotsSource.split('\n').filter((line) => line.startsWith('Sitemap:'));
  expect(sitemapLines).toEqual(['Sitemap: https://arktrading.co.jp/sitemap-index.xml']);
});

it('emits canonical trailing-slash product URLs from brand ItemList schemas', () => {
  expect(jaBrandPageSource).toContain('${SITE_DOMAIN}/inventory/${p.urlSlug}/');
  expect(enBrandPageSource).toContain('${SITE_DOMAIN}/en/inventory/${p.urlSlug}/');
});
