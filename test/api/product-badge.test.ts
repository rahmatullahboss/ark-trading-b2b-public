import { describe, expect, it } from 'vitest';

import { getProductStatusBadge } from '../../src/lib/productBadge';

describe('product status badge', () => {
  it('uses the Japanese label for new stock', () => {
    const badge = getProductStatusBadge('new', 'ja');
    expect(badge.label).toBe('新着');
    expect(badge.ribbonWidthClass).toContain('w-28');
  });

  it('uses a wider ribbon for sold out stock', () => {
    const badge = getProductStatusBadge('sold_out', 'en');
    expect(badge.label).toBe('SOLD OUT');
    expect(badge.ribbonWidthClass).toContain('w-32');
  });

  it('uses a coming soon label and amber styling for coming soon stock', () => {
    const badge = getProductStatusBadge('coming_soon', 'en');
    expect(badge.label).toBe('COMING SOON');
    expect(badge.cardBgClass).toBe('bg-amber-600');
    expect(badge.detailClass).toContain('text-amber-700');
  });
});
