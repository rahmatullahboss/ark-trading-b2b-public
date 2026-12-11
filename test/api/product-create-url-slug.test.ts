import { describe, it, expect, vi } from 'vitest';
import app from '../../src/worker';

/**
 * After migration 0017 added a NOT NULL UNIQUE `url_slug` column to
 * `products`, every INSERT into that table must provide a value or the
 * `batch()` call fails with a constraint violation and the endpoint
 * responds with `Failed to create product`.  These tests pin the
 * contract: the create endpoint must include `url_slug` in its INSERT.
 */
describe('POST /api/products — url_slug is included in the INSERT', () => {
  it('passes a non-empty url_slug to the products INSERT', async () => {
    const executedStatements: Array<{ sql: string; values: unknown[] }> = [];
    // D1 session fallback returns the admin user for the test session.
    const futureExpiry = Math.floor(Date.now() / 1000) + 3600;
    const sessionFirst = vi.fn(async () => ({ user_id: 'admin-user', expires_at: futureExpiry }));
    const allResults: { sql: string; values: unknown[] }[] = [];
    const createStatement = (sql: string) => {
      allResults.push({ sql, values: [] });
      return {
        bind: (...values: unknown[]) => {
          const last = allResults[allResults.length - 1]!;
          last.values = values;
          return {
            all: vi.fn(async () => ({ results: [] })),
            first: vi.fn(async () => null),
            run: vi.fn(async () => ({ success: true })),
          };
        },
      };
    };
    const mockDb = {
      prepare: vi.fn((sql: string) => {
        if (sql.includes('SELECT user_id')) {
          return {
            bind: vi.fn(() => ({
              all: vi.fn(async () => ({ results: [] })),
              first: sessionFirst,
              run: vi.fn(async () => ({ success: true })),
            })),
          };
        }
        return createStatement(sql);
      }),
      batch: vi.fn(async () => []),
    };
    // Patch createStatement to make the category lookup return a row so
    // the route passes its category validation.  This test focuses on the
    // INSERT, not on category validation.
    const originalCreate = createStatement;
    const patchedCreate = (sql: string) => {
      const stmt = originalCreate(sql);
      const bind = stmt.bind;
      stmt.bind = (...values: unknown[]) => {
        const chained = bind(...values);
        const firstFn = chained.first;
        chained.first = vi.fn(async () => {
          if (sql.includes('SELECT * FROM categories WHERE slug = ?')) {
            return {
              id: 'cat-excavator',
              slug: 'excavator',
              label_en: 'Excavator',
              label_ja: '油圧ショベル',
              sort_order: 0,
              is_active: 1,
            } as never;
          }
          return firstFn();
        });
        return chained;
      };
      return stmt;
    };
    (mockDb.prepare as unknown as { mockImplementation: (fn: (s: string) => unknown) => void }).mockImplementation((sql: string) => {
      if (sql.includes('SELECT user_id')) {
        return {
          bind: vi.fn(() => ({
            all: vi.fn(async () => ({ results: [] })),
            first: sessionFirst,
            run: vi.fn(async () => ({ success: true })),
          })),
        };
      }
      return patchedCreate(sql);
    });
    const mockSession = {
      // KV get throws → triggers D1 fallback path.
      get: vi.fn(async () => { throw new Error('kv offline'); }),
    };
    const mockQueue = {
      send: vi.fn(async () => undefined),
    };

    const req = new Request('http://localhost/api/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'auth_session=test-session',
      },
      body: JSON.stringify({
        name_en: 'Caterpillar 320D Excavator',
        name_ja: 'CAT 320D 油圧ショベル',
        category: 'excavator',
        brand: 'Caterpillar',
        model: '320D',
        price: 'Ask for Price',
        status: 'in_stock',
        yard_id: 'nagoya',
        images: ['/api/upload/cat-320d-1.webp'],
      }),
    });

    let res;
    try {
      res = await app.fetch(req, {
        DB: mockDb,
        SESSION: mockSession,
        NEWSLETTER_QUEUE: mockQueue,
        ADMIN_ALLOWED_IPS: 'unknown',
      } as any, {} as any);
    } catch (e) {
      throw new Error(`fetch threw: ${e instanceof Error ? e.message : e}`);
    }
    if (res.status !== 201) {
      const body = await res.text();
      throw new Error(`expected 201, got ${res.status}: ${body}\n\nall prepared statements (${allResults.length}): ${JSON.stringify(allResults.map(r => r.sql), null, 2)}`);
    }

    // Copy captured statements into the test-scope array.
    allResults.forEach((s) => executedStatements.push(s));
    expect(executedStatements.length, 'mockDb.prepare should have been called').toBeGreaterThan(0);

    // First find the actual product INSERT (skip the PRAGMA).
    const insert = executedStatements.find((s) => /INSERT\s+INTO\s+products\b/i.test(s.sql));
    expect(insert, 'expected an INSERT INTO products statement').toBeDefined();
    // The column list inside the INSERT must mention url_slug.
    expect(insert!.sql).toMatch(/INSERT\s+INTO\s+products\s*\([^)]*url_slug/i);
    // The corresponding bind() value must not be null/undefined/empty.
    const urlSlugValue = insert!.values.find((v) => typeof v === 'string' && v.includes('-'));
    expect(urlSlugValue, 'expected a non-empty url_slug string in the bind values').toBeTruthy();
  });
});
