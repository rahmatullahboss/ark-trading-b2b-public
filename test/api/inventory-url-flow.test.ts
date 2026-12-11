import { describe, expect, it, vi } from 'vitest';
import { getProductUrlSlugById } from '../../src/lib/db';
import type { D1Database } from '@cloudflare/workers-types';

function makeDb(handler: (sql: string, args: any[]) => any): D1Database {
  const prepare = vi.fn((sql: string) => ({
    bind: (...args: any[]) => {
      const out = handler(sql, args);
      return {
        all: vi.fn().mockResolvedValue(out.all ?? { results: [] }),
        first: vi.fn().mockResolvedValue(out.first ?? null),
        run: vi.fn().mockResolvedValue(out.run ?? { success: true }),
      };
    },
  }));
  return { prepare } as unknown as D1Database;
}

describe('inventory URL flow: legacy UUID → new SEO slug', () => {
  it('redirects a bare-UUID request to its SEO url_slug', async () => {
    // Simulate the page-level handler: when a UUID is presented, look up
    // the url_slug and return a 301 destination path.
    const db = makeDb(() => ({
      first: {
        id: '8ce9253c-7ba4-4299-bccf-4614471114b1',
        url_slug: 'caterpillar-313csr-excavator-8ce9253c',
        brand: 'Caterpillar', model: '313CSR', category: 'excavator',
      },
    }));
    const slug = await getProductUrlSlugById(db, '8ce9253c-7ba4-4299-bccf-4614471114b1');
    expect(slug).toBe('caterpillar-313csr-excavator-8ce9253c');
    // The page would do: return Astro.redirect(`/inventory/${slug}/`, 301);
    expect(`/inventory/${slug}/`).toBe('/inventory/caterpillar-313csr-excavator-8ce9253c/');
  });

  it('redirects a /en/inventory UUID request to /en/inventory url_slug', async () => {
    const db = makeDb(() => ({
      first: {
        id: '8ce9253c-7ba4-4299-bccf-4614471114b1',
        url_slug: 'caterpillar-313csr-excavator-8ce9253c',
        brand: 'Caterpillar', model: '313CSR', category: 'excavator',
      },
    }));
    const slug = await getProductUrlSlugById(db, '8ce9253c-7ba4-4299-bccf-4614471114b1');
    expect(`/en/inventory/${slug}/`).toBe('/en/inventory/caterpillar-313csr-excavator-8ce9253c/');
  });

  it('falls back to a computed slug when the column is null (un-backfilled row)', async () => {
    const db = makeDb(() => ({
      first: {
        id: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
        url_slug: null,
        brand: 'Komatsu', model: 'PC200-8', category: 'excavator',
      },
    }));
    const slug = await getProductUrlSlugById(db, 'ffffffff-ffff-ffff-ffff-ffffffffffff');
    expect(slug).toBe('komatsu-pc200-8-excavator-ffffffff');
  });

  it('returns null when the UUID is not a real product', async () => {
    const db = makeDb(() => ({ first: null }));
    const slug = await getProductUrlSlugById(db, '00000000-0000-0000-0000-000000000000');
    expect(slug).toBeNull();
  });
});

describe('inventory URL flow: slug request → product detail', () => {
  it('a clean url_slug request resolves via getProductByUrlSlug', async () => {
    const db = makeDb((sql) => {
      if (sql.includes('WHERE p.url_slug = ?')) {
        return {
          first: {
            id: '8ce9253c-7ba4-4299-bccf-4614471114b1',
            url_slug: 'caterpillar-313csr-excavator-8ce9253c',
            name_en: 'CAT 313CSR',
            name_ja: 'CAT 313CSR',
            category: 'excavator',
            brand: 'Caterpillar', model: '313CSR',
            status: 'in_stock', in_stock: 1, is_featured: 0, yard_id: 'y1',
          },
        };
      }
      if (sql.includes('FROM product_images')) return { all: { results: [] } };
      return {};
    });
    const { getProductByUrlSlug } = await import('../../src/lib/db');
    const product = await getProductByUrlSlug(db, 'caterpillar-313csr-excavator-8ce9253c');
    expect(product).not.toBeNull();
    expect(product!.brand).toBe('Caterpillar');
    expect(product!.urlSlug).toBe('caterpillar-313csr-excavator-8ce9253c');
  });
});
