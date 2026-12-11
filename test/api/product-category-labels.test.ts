import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const productCardSource = readFileSync(
  new URL('../../src/components/ProductCard.astro', import.meta.url),
  'utf8',
);
const legacyProductsPageSource = readFileSync(
  new URL('../../src/pages/products/index.astro', import.meta.url),
  'utf8',
);
const inventoryPageSource = readFileSync(
  new URL('../../src/pages/inventory/index.astro', import.meta.url),
  'utf8',
);

describe('public product card SEO links and category labels', () => {
  it('lets ProductCard receive a DB-backed category label instead of only using hardcoded i18n labels', () => {
    expect(productCardSource).toContain('categoryLabel?: string');
    expect(productCardSource).toContain('categoryLabel: categoryLabelOverride');
    expect(productCardSource).toContain('categoryLabelOverride || getCategoryLabel(locale, category)');
  });

  it('redirects the legacy products listing to the canonical inventory listing', () => {
    expect(legacyProductsPageSource).toContain("return Astro.redirect('/inventory/', 301)");
  });

  it('links inventory cards directly to slash-terminated canonical product URLs', () => {
    expect(inventoryPageSource).toContain('href: `/inventory/${product.urlSlug}/`');
  });
});
