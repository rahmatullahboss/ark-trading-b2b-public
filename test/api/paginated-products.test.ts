import { describe, expect, it, vi } from 'vitest';

import { getPaginatedProducts } from '../../src/lib/db';

describe('getPaginatedProducts', () => {
  it('maps joined yard_name into yardName for stock list cards', async () => {
    const row = {
      id: 'unit-1',
      name_en: 'Excavator',
      name_ja: '油圧ショベル',
      category: 'excavator',
      brand: 'Komatsu',
      model: 'PC200',
      year: '2020',
      condition: 'Good',
      serial_number: null,
      operating_hours: '2500',
      mileage: null,
      weight: null,
      price: '1200000',
      thumbnail: null,
      status: 'in_stock',
      ref_number: 'ARK-001',
      yard_id: 'Osaka',
      yard_name: null,
      in_stock: 1,
      is_featured: 0,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-02T00:00:00.000Z',
    };

    const all = vi.fn().mockResolvedValue({ results: [row] });
    const first = vi.fn().mockResolvedValue({ total: 1 });
    const bind = vi.fn(() => ({ all, first }));
    const prepare = vi.fn(() => ({ bind }));
    const db = { prepare } as unknown as D1Database;

    const result = await getPaginatedProducts(db, { page: 1, limit: 12 });

    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.yardName).toBe('Osaka Yard');
    expect(result.data[0]?.yardId).toBe('osaka');
  });
});
