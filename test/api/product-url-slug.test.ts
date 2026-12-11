import { describe, expect, it, vi } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import {
  getProductByUrlSlug,
  getProductUrlSlug,
  getProductUrlSlugById,
} from '../../src/lib/db';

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

describe('getProductByUrlSlug', () => {
  it('returns the product whose url_slug column matches the input', async () => {
    const db = makeDb((sql, args) => {
      if (sql.includes('WHERE p.url_slug = ?')) {
        expect(args[0]).toBe('caterpillar-313csr-excavator-8ce9253c');
        return {
          first: {
            id: '8ce9253c-7ba4-4299-bccf-4614471114b1',
            url_slug: 'caterpillar-313csr-excavator-8ce9253c',
            name_en: 'CAT 313CSR Excavator',
            name_ja: 'CAT 313CSR 油圧ショベル',
            category: 'excavator',
            brand: 'Caterpillar',
            model: '313CSR',
            status: 'in_stock',
            in_stock: 1,
            is_featured: 0,
            yard_id: 'yard-1',
          },
        };
      }
      if (sql.includes('FROM product_images')) {
        return { all: { results: [{ url: '/img/1.jpg' }] } };
      }
      return {};
    });

    const product = await getProductByUrlSlug(db, 'caterpillar-313csr-excavator-8ce9253c');
    expect(product).not.toBeNull();
    expect(product!.brand).toBe('Caterpillar');
    expect(product!.model).toBe('313CSR');
    expect(product!.category).toBe('excavator');
  });

  it('returns null when no product matches the url_slug', async () => {
    const db = makeDb(() => ({ first: null }));
    const product = await getProductByUrlSlug(db, 'caterpillar-320-excavator-ffffffff');
    expect(product).toBeNull();
  });
});

describe('getProductUrlSlug (single fetch)', () => {
  it('returns the url_slug column for a given product id', async () => {
    const db = makeDb((_sql, args) => {
      expect(args[0]).toBe('8ce9253c-7ba4-4299-bccf-4614471114b1');
      return { first: { url_slug: 'caterpillar-313csr-excavator-8ce9253c' } };
    });
    expect(await getProductUrlSlug(db, '8ce9253c-7ba4-4299-bccf-4614471114b1'))
      .toBe('caterpillar-313csr-excavator-8ce9253c');
  });

  it('returns null when the product is not found', async () => {
    const db = makeDb(() => ({ first: null }));
    expect(await getProductUrlSlug(db, 'missing')).toBeNull();
  });
});

describe('getProductUrlSlugById', () => {
  it('falls back to the computed slug when url_slug column is null', async () => {
    // Old rows may have url_slug NULL right after a partial migration; the
    // helper should compute the slug on the fly so the redirect map still
    // works for those records.
    const db = makeDb((_sql, args) => {
      expect(args[0]).toBe('11111111-1111-1111-1111-111111111111');
      return {
        first: {
          id: '11111111-1111-1111-1111-111111111111',
          url_slug: null,
          brand: 'Caterpillar',
          model: '320D',
          category: 'excavator',
        },
      };
    });
    const slug = await getProductUrlSlugById(db, '11111111-1111-1111-1111-111111111111');
    expect(slug).toBe('caterpillar-320d-excavator-11111111');
  });

  it('returns the stored url_slug when present', async () => {
    const db = makeDb(() => ({
      first: {
        id: '22222222-2222-2222-2222-222222222222',
        url_slug: 'komatsu-pc78-mini-excavator-22222222',
        brand: 'Komatsu',
        model: 'PC78',
        category: 'mini_excavator',
      },
    }));
    const slug = await getProductUrlSlugById(db, '22222222-2222-2222-2222-222222222222');
    expect(slug).toBe('komatsu-pc78-mini-excavator-22222222');
  });

  it('returns null when the product does not exist', async () => {
    const db = makeDb(() => ({ first: null }));
    expect(await getProductUrlSlugById(db, 'missing-id')).toBeNull();
  });
});
