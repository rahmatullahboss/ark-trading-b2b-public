import { describe, expect, it, vi } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import { parseProductUrlSlug } from '../../src/lib/productSlug';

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

describe('legacy UUID vs new slug classification', () => {
  // A raw UUID is 36 chars with hyphens (8-4-4-4-12).
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const isUuid = (s: string) => UUID_RE.test(s);

  it('treats a 36-char dashed-hex as a legacy UUID', () => {
    expect(isUuid('8ce9253c-7ba4-4299-bccf-4614471114b1')).toBe(true);
  });

  it('treats a brand-model slug as NOT a legacy UUID', () => {
    expect(isUuid('caterpillar-313csr-excavator-8ce9253c')).toBe(false);
  });

  it('treats an unknown word-only slug as NOT a legacy UUID', () => {
    expect(isUuid('something-random')).toBe(false);
  });

  it('parseProductUrlSlug extracts the 8-char prefix for direct lookups', () => {
    // 8 hex chars at the END of the slug is enough to identify the product
    // because we backfill url_slug with that exact prefix.
    expect(parseProductUrlSlug('caterpillar-313csr-excavator-8ce9253c')).toBe('8ce9253c');
  });
});

describe('legacy-URL lookup shape', () => {
  it('getProductUrlSlugById returns the stored url_slug column', async () => {
    const db = makeDb(() => ({
      first: { id: 'aaa', url_slug: 'cat-320-excavator-aaaaaaaa', brand: 'Cat', model: '320', category: 'excavator' },
    }));
    const { getProductUrlSlugById } = await import('../../src/lib/db');
    const slug = await getProductUrlSlugById(db, 'aaa');
    expect(slug).toBe('cat-320-excavator-aaaaaaaa');
  });

  it('getProductUrlSlugById computes a slug when url_slug column is null', async () => {
    const db = makeDb(() => ({
      first: { id: '11111111-1111-1111-1111-111111111111', url_slug: null, brand: 'Cat', model: '320D L', category: 'excavator' },
    }));
    const { getProductUrlSlugById } = await import('../../src/lib/db');
    const slug = await getProductUrlSlugById(db, '11111111-1111-1111-1111-111111111111');
    expect(slug).toBe('cat-320d-l-excavator-11111111');
  });

  it('getProductUrlSlugById returns null for unknown product id', async () => {
    const db = makeDb(() => ({ first: null }));
    const { getProductUrlSlugById } = await import('../../src/lib/db');
    expect(await getProductUrlSlugById(db, 'missing-id')).toBeNull();
  });
});
