import { describe, expect, it } from 'vitest';

import { getStockOrderBy } from '../../src/lib/db';

describe('stock sort order', () => {
  it('sorts new items first, then active stock, then sold out items last', () => {
    const order = getStockOrderBy('p');
    expect(order).toContain("COALESCE(p.status, 'in_stock') = 'new'");
    expect(order).toContain("COALESCE(p.status, 'in_stock') = 'sold_out'");
    expect(order).toContain('p.in_stock = 0');
    expect(order).toContain('p.created_at DESC');
  });
});
