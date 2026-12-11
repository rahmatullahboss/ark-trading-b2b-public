import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
describe('brand inventory labels', () => {
  const en = readFileSync(new URL('../../src/pages/en/inventory/brands/[brand]/index.astro', import.meta.url), 'utf8');
  const ja = readFileSync(new URL('../../src/pages/inventory/brands/[brand]/index.astro', import.meta.url), 'utf8');
  it('uses the complete aggregate, not just visible products', () => {
    for (const page of [en, ja]) {
      expect(page).toContain('const inStockCount = finalPagination.inStockTotal;');
      expect(page).not.toContain('finalProducts.filter(p => p.inStock).length');
    }
  });
  it('keeps listing totals separate from stock in both locales', () => {
    expect(en).toContain('Inventory Listings');
    expect(en).toContain('in stock ·');
    expect(ja).toContain('掲載台数');
    expect(ja).toContain('在庫あり');
  });
});
