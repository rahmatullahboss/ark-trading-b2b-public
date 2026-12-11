import { describe, expect, it } from 'vitest';
import { productUrlSlug, parseProductUrlSlug, CATEGORY_SLUG_OVERRIDES } from '../../src/lib/productSlug';

describe('productUrlSlug', () => {
  it('slugifies a typical product into brand-model-category', () => {
    expect(productUrlSlug({
      id: '8ce9253c-7ba4-4299-bccf-4614471114b1',
      brand: 'Caterpillar',
      model: '313CSR',
      category: 'excavator',
    })).toBe('caterpillar-313csr-excavator-8ce9253c');
  });

  it('lowercases and converts spaces to hyphens', () => {
    expect(productUrlSlug({
      id: 'abc-123',
      brand: 'John Deere',
      model: '310 SL',
      category: 'mini_excavator',
    })).toBe('john-deere-310-sl-mini-excavator-abc123');
  });

  it('strips non-alphanumeric characters from brand and model', () => {
    expect(productUrlSlug({
      id: 'zzz-999',
      brand: 'Kobelco / Kobe Steel',
      model: 'SK200-8 (LC)',
      category: 'excavator',
    })).toBe('kobelco-kobe-steel-sk200-8-lc-excavator-zzz999');
  });

  it('truncates the UUID suffix to 8 hex chars for compactness', () => {
    expect(productUrlSlug({
      id: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
      brand: 'Cat',
      model: '320',
      category: 'excavator',
    })).toBe('cat-320-excavator-ffffffff');
  });

  it('applies category slug overrides (mini_excavator → mini-excavator)', () => {
    expect(CATEGORY_SLUG_OVERRIDES['mini_excavator']).toBe('mini-excavator');
    expect(CATEGORY_SLUG_OVERRIDES['wheel_loader']).toBe('wheel-loader');
    expect(CATEGORY_SLUG_OVERRIDES['dump_truck']).toBe('dump-truck');
  });

  it('falls back to a sanitized category when no override exists', () => {
    const slug = productUrlSlug({
      id: 'x-1',
      brand: 'Komatsu',
      model: 'PC78',
      category: 'mini_excavator',
    });
    expect(slug).toContain('mini-excavator');
    expect(slug).not.toContain('mini_excavator');
  });

  it('collapses repeated hyphens and trims leading/trailing hyphens', () => {
    expect(productUrlSlug({
      id: 'a-1',
      brand: '  Hitachi  ',
      model: '  ZX120  ',
      category: 'excavator',
    })).toBe('hitachi-zx120-excavator-a1');
  });

  it('is deterministic — same input always produces the same slug', () => {
    const input = {
      id: '00000000-0000-0000-0000-000000000001',
      brand: 'Cat',
      model: '320D L',
      category: 'excavator',
    };
    expect(productUrlSlug(input)).toBe(productUrlSlug(input));
  });

  it('produces different slugs for two different products with the same brand/model/category', () => {
    const slug1 = productUrlSlug({
      id: '11111111-1111-1111-1111-111111111111',
      brand: 'Cat', model: '320D', category: 'excavator',
    });
    const slug2 = productUrlSlug({
      id: '22222222-2222-2222-2222-222222222222',
      brand: 'Cat', model: '320D', category: 'excavator',
    });
    expect(slug1).not.toBe(slug2);
  });
});

describe('parseProductUrlSlug', () => {
  it('extracts the UUID prefix from a slug', () => {
    expect(parseProductUrlSlug('caterpillar-313csr-excavator-8ce9253c')).toBe('8ce9253c');
  });

  it('returns the full string if no UUID suffix is detected', () => {
    // A 32-char hex string anywhere in the slug is treated as the UUID prefix.
    expect(parseProductUrlSlug('cat-320-abcdef0123456789abcdef01234567')).toBe('abcdef0123456789abcdef01234567');
  });

  it('returns null for slugs without a 8+ hex-char suffix', () => {
    expect(parseProductUrlSlug('cat-320-excavator')).toBeNull();
  });
});
