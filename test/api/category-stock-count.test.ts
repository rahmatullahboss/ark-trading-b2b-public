import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { getPaginatedProducts } from '../../src/lib/db';

describe('category stock count', () => {
  it('uses the full filtered aggregate rather than the paginated result length', async () => {
    const queries: string[] = [];
    const bind = vi.fn();
    const db = {
      prepare(query: string) {
        queries.push(query);
        return { bind(...args: unknown[]) {
          bind(...args);
          return { all: async () => ({ results: [] }), first: async () => ({ total: 57, in_stock_total: 31 }) };
        } };
      },
    } as unknown as D1Database;
    const result = await getPaginatedProducts(db, { category: 'excavator', limit: 24 });
    expect(result.pagination).toMatchObject({ total: 57, inStockTotal: 31, totalPages: 3 });
    expect(queries[1]).toContain("p.status IN ('in_stock', 'new')");
    expect(queries[1]).toContain("p.in_stock = 1");
    expect(queries[1]).toContain('WHERE category = ?');
    expect(bind).toHaveBeenCalledWith('excavator');
    expect(queries).toHaveLength(2);
  });

  it('labels total listings separately from actual in-stock inventory in both locales', () => {
    const en = readFileSync(new URL('../../src/pages/en/inventory/[id].astro', import.meta.url), 'utf8');
    const ja = readFileSync(new URL('../../src/pages/inventory/[id].astro', import.meta.url), 'utf8');
    for (const page of [en, ja]) {
      expect(page).toContain('const catInStockCount = catPagination.inStockTotal;');
      expect(page).not.toContain('catProducts.filter(p => p.inStock).length');
    }
    expect(en).toContain('Inventory Listings');
    expect(en).not.toContain('pagination.total} ${categoryContent.nameEn} In Stock');
    expect(ja).toContain('掲載台数');
    expect(ja).toContain('在庫あり');
  });
});
