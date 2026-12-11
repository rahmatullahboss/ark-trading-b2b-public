import { describe, expect, it } from 'vitest';
import { inventoryMetaDescription } from '../../src/lib/seo';

describe('inventory metadata', () => {
  it('accurately distinguishes sold inventory in both locales', () => {
    const item = { brand: 'Komatsu', model: '530', status: 'sold_out', refNumber: 'ARK-01' };
    expect(inventoryMetaDescription('Komatsu 530 Wheel Loader', item, 'en')).toMatch(/^Sold out\./);
    expect(inventoryMetaDescription('コマツ530', item, 'ja')).toMatch(/^売切れ。/);
    expect(inventoryMetaDescription('Komatsu 530 Wheel Loader', item, 'en')).toContain('Ref: ARK-01');
  });
  it('does not claim stock or verification without evidence', () => {
    expect(inventoryMetaDescription('Machine', {}, 'en')).not.toMatch(/verified|ready for export|in stock/i);
    expect(inventoryMetaDescription('Machine', { status: 'coming_soon' }, 'en')).toMatch(/^Coming soon\./);
    expect(inventoryMetaDescription('Machine', { status: 'in_stock' }, 'en')).toContain('availability');
  });
  it('preserves the sold status even for long names', () => {
    expect(inventoryMetaDescription('Machine '.repeat(100), {status: 'sold_out'}, 'en')).toMatch(/^Sold out\./);
  });
});
