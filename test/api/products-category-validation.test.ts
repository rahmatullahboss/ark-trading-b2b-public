import { describe, expect, it, vi } from 'vitest';
import app from '../../src/worker';

type CategoryRow = {
  id: string;
  slug: string;
  label_en: string;
  label_ja: string;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
};

function createProductDbMock(initialCategories: CategoryRow[] = []) {
  const categories = [...initialCategories];
  const executedStatements: Array<{ sql: string; values: unknown[] }> = [];

  const db = {
    prepare: vi.fn((sql: string) => ({
      first: vi.fn(async () => {
        if (sql.includes('SELECT slug FROM categories LIMIT 1')) {
          return categories[0] ? { slug: categories[0].slug } : null;
        }
        if (sql.includes('SELECT id, name_en, name_ja, brand, model, year, category, ref_number, url_slug FROM products WHERE id = ?')) {
          // The PUT tests assume the product exists so the category check
          // runs (returning the 400).  Returning a stub row keeps the
          // route from short-circuiting to 404.
          return {
            id: 'product-1',
            name_en: 'Existing Product',
            name_ja: '既存商品',
            brand: 'CAT',
            model: '320D',
            year: null,
            category: 'excavator',
            ref_number: 'existing-ref',
            url_slug: 'cat-320d-excavator-existing',
          };
        }
        return null;
      }),
      bind: (...values: unknown[]) => ({
        all: vi.fn(async () => ({ results: [] })),
        first: vi.fn(async () => {
          if (sql.includes('SELECT * FROM categories WHERE slug = ?')) {
            return categories.find((category) => category.slug === values[0]) || null;
          }
          return null;
        }),
        run: vi.fn(async () => {
          executedStatements.push({ sql, values });
          if (sql.includes('INSERT OR IGNORE INTO categories')) {
            const slug = values[1] as string;
            if (!categories.some((category) => category.slug === slug)) {
              categories.push({
                id: values[0] as string,
                slug,
                label_en: values[2] as string,
                label_ja: values[3] as string,
                sort_order: values[4] as number,
                is_active: values[5] as number,
                created_at: '2026-06-15 00:00:00',
                updated_at: '2026-06-15 00:00:00',
              });
            }
          }
          return { success: true, meta: { changes: 1 } };
        }),
      }),
    })),
    batch: vi.fn(async () => []),
  } as any;

  return { db, executedStatements };
}

describe('Products API category validation', () => {
  it('rejects product creation with an unknown category slug before writing product rows', async () => {
    const { db } = createProductDbMock();
    const session = { get: vi.fn(async () => 'admin-user') };

    const req = new Request('http://localhost/api/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'auth_session=test-session',
      },
      body: JSON.stringify({
        name_en: 'Invalid Category Product',
        category: 'not_real_category',
        status: 'in_stock',
      }),
    });

    const res = await app.fetch(req, { DB: db, SESSION: session } as any, {} as any);

    expect(res.status).toBe(400);
    expect(db.batch).not.toHaveBeenCalled();
  });

  it('rejects product updates with an unknown category slug before writing product rows', async () => {
    const futureExpiry = Math.floor(Date.now() / 1000) + 3600;
    const sessionFirst = vi.fn(async () => ({ user_id: 'admin-user', expires_at: futureExpiry }));
    const { db, executedStatements } = createProductDbMock();
    // Re-route the existing prepare mock so that session lookups (KV-fallback
    // path) and the products "SELECT … WHERE id = ?" path return the right
    // rows.  The rest of the prepare behaviour is preserved.
    (db.prepare as unknown as { mockImplementation: (fn: (s: string) => unknown) => void }).mockImplementation((sql: string) => {
      if (sql.includes('SELECT user_id, expires_at') || sql.includes('SELECT user_id ')) {
        return {
          bind: vi.fn(() => ({
            all: vi.fn(async () => ({ results: [] })),
            first: sessionFirst,
            run: vi.fn(async () => ({ success: true })),
          })),
        };
      }
      if (sql.includes('SELECT id, name_en, name_ja, brand, model, year, category, ref_number, url_slug FROM products WHERE id = ?')) {
        return {
          bind: vi.fn(() => ({
            all: vi.fn(async () => ({ results: [] })),
            first: vi.fn(async () => ({
              id: 'product-1',
              name_en: 'Existing Product',
              name_ja: '既存商品',
              brand: 'CAT',
              model: '320D',
              year: null,
              category: 'excavator',
              ref_number: 'existing-ref',
              url_slug: 'cat-320d-excavator-existing',
            })),
            run: vi.fn(async () => ({ success: true })),
          })),
        };
      }
      // Fallback: use a fresh statement that satisfies all other queries.
      return {
        bind: (...values: unknown[]) => ({
          all: vi.fn(async () => ({ results: [] })),
          first: vi.fn(async () => {
            if (sql.includes('SELECT * FROM categories WHERE slug = ?')) {
              return null;
            }
            return null;
          }),
          run: vi.fn(async () => {
            executedStatements.push({ sql, values });
            return { success: true, meta: { changes: 1 } };
          }),
        }),
      };
    });
    const mockSession = { get: vi.fn(async () => { throw new Error('kv offline'); }) };

    const req = new Request('http://localhost/api/products/product-1', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'auth_session=test-session',
      },
      body: JSON.stringify({
        category: 'not_real_category',
      }),
    });

    const res = await app.fetch(req, { DB: db, SESSION: mockSession } as any, {} as any);

    expect(res.status).toBe(400);
    expect(db.batch).not.toHaveBeenCalled();
  });
});
