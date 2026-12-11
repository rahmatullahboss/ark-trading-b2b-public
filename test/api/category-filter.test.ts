import { describe, expect, it } from 'vitest';

import { normalizeCategoryParam } from '../../src/lib/productCategories';

describe('inventory category filter normalization', () => {
  it('maps legacy homepage labels to stored category slugs', () => {
    expect(normalizeCategoryParam('Excavators')).toBe('excavator');
    expect(normalizeCategoryParam('Tractors')).toBe('tractor');
    expect(normalizeCategoryParam('Commercial Trucks')).toBe('dump_truck');
    expect(normalizeCategoryParam('Passenger Vehicles')).toBe('used_car');
  });

  it('preserves current slug values', () => {
    expect(normalizeCategoryParam('wheel_loader')).toBe('wheel_loader');
    expect(normalizeCategoryParam('mini_excavator')).toBe('mini_excavator');
    expect(normalizeCategoryParam('others')).toBe('others');
  });
});
