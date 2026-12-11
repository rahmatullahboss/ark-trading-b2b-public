import { describe, it, expect, vi } from 'vitest';
import app from '../../src/worker';
import { productMutationSchema } from '../../src/schemas/product';
import { moveImage, normalizeProductFormValues } from '../../src/admin/pages/productEditUtils';

describe('Products API endpoint', () => {
  it('should accept valid get requests for products with default pagination', async () => {
    // Mock the D1 DB via environment
    const mockDb = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({
          all: vi.fn(() => Promise.resolve({ results: [] })),
          first: vi.fn(() => Promise.resolve({ total: 0 }))
        }))
      }))
    };

    const req = new Request('http://localhost/api/products?page=1&limit=10', {
      method: 'GET'
    });
    
    const res = await app.fetch(req, { DB: mockDb } as any, {} as any);
    expect(res.status).toBe(200);
    
    const json = await res.json() as any;
    expect(json.data).toEqual([]);
    expect(json.pagination.page).toBe(1);
    expect(json.pagination.total).toBe(0);
  });

  it('should prevent creating a product without auth', async () => {
    const req = new Request('http://localhost/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name_en: 'Test Product' })
    });

    const res = await app.fetch(req, { ADMIN_ALLOWED_IPS: 'unknown' } as any, {} as any);
    expect(res.status).toBe(401);
  });

  it('accepts a minimal product payload with only the English name', () => {
    const result = productMutationSchema.parse({ name_en: 'Test Product' });

    expect(result.name_en).toBe('Test Product');
    expect(result.category).toBe('others');
    expect(result.status).toBe('in_stock');
    expect(result.yard_id).toBe('nagoya');
    expect(result.notify_subscribers).toBe(false);
  });

  it('accepts a minimal product payload with only the Japanese name', () => {
    const result = productMutationSchema.parse({ name_ja: 'テスト商品' });

    expect(result.name_en).toBe('テスト商品');
    expect(result.name_ja).toBe('テスト商品');
    expect(result.status).toBe('in_stock');
  });

  it('accepts relative uploaded image paths', () => {
    const result = productMutationSchema.parse({
      name_en: 'Test Product',
      images: ['/api/upload/test-image.webp'],
    });

    expect(result.images).toEqual(['/api/upload/test-image.webp']);
  });

  it('rejects more than 10 product images', () => {
    const images = Array.from({ length: 11 }, (_, index) => `/api/upload/test-${index}.webp`);

    const result = productMutationSchema.safeParse({
      name_en: 'Test Product',
      images,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe('You can upload up to 10 images');
    }
  });

  it('moves product images forward in the gallery order', () => {
    const orderedImages = ['/api/upload/1.webp', '/api/upload/2.webp', '/api/upload/3.webp'];

    expect(moveImage(orderedImages, 2, 0)).toEqual([
      '/api/upload/3.webp',
      '/api/upload/1.webp',
      '/api/upload/2.webp',
    ]);
  });

  it('keeps the same product image order for invalid moves', () => {
    const orderedImages = ['/api/upload/1.webp', '/api/upload/2.webp'];

    expect(moveImage(orderedImages, -1, 1)).toBe(orderedImages);
    expect(moveImage(orderedImages, 0, 0)).toBe(orderedImages);
    expect(moveImage(orderedImages, 0, 5)).toBe(orderedImages);
  });

  it('normalizes legacy product API payloads for edit forms', () => {
    const normalized = normalizeProductFormValues({
      name_en: 'Test Product',
      name_ja: null,
      brand: null,
      model: null,
      thumbnail: null,
      ref_number: null,
      is_featured: 0,
      images: [{ url: '/api/upload/test-image.webp' }],
      notify_subscribers: null,
      notify_subscribers_list: null,
    });

    expect(normalized.name_ja).toBe('');
    expect(normalized.brand).toBe('');
    expect(normalized.ref_number).toBe('');
    expect(normalized.is_featured).toBe(false);
    expect(normalized.thumbnail).toBeUndefined();
    expect(normalized.images).toEqual(['/api/upload/test-image.webp']);
    expect(normalized.notify_subscribers_list).toEqual([]);
  });

  it('accepts normalized legacy edit payloads', () => {
    const result = productMutationSchema.safeParse(normalizeProductFormValues({
      name_en: 'Test Product',
      name_ja: null,
      brand: null,
      model: null,
      year: null,
      condition: null,
      serial_number: null,
      operating_hours: '3643',
      mileage: null,
      weight: null,
      price: 'Ask for Price',
      thumbnail: null,
      category: 'excavator',
      status: 'in_stock',
      is_featured: 0,
      images: [{ url: '/api/upload/test-image.webp' }],
      yard_id: 'nagoya',
      ref_number: null,
      notify_subscribers: false,
      notify_type: 'all',
      notify_subscribers_list: [],
    }));

    expect(result.success).toBe(true);
  });

  it('syncs the product thumbnail to the first image when updating image order', async () => {
    const executedStatements: Array<{ sql: string; values: unknown[] }> = [];
    const createStatement = (sql: string) => {
      const stmt: any = {
        bind: (...values: unknown[]) => {
          const statement = { sql, values };
          executedStatements.push(statement);
          return {
            ...statement,
            all: vi.fn(async () => ({ results: [] })),
            first: vi.fn(async () => {
              // Treat category-lookup SELECTs as if the seeded category
              // exists so the route does not 400.  The route only uses
              // `first()` for the categories check, and we want to exercise
              // the UPDATE/INSERT paths that follow.
              if (sql.includes('SELECT * FROM categories WHERE slug = ?')) {
                return {
                  id: 'cat-excavator',
                  slug: 'excavator',
                  label_en: 'Excavator',
                  label_ja: '油圧ショベル',
                  sort_order: 0,
                  is_active: 1,
                };
              }
              if (sql.includes('SELECT id, name_en, name_ja, brand, model, year, category, ref_number, url_slug FROM products WHERE id = ?')) {
                return {
                  id: values[0] as string,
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
            run: vi.fn(async () => ({ success: true })),
          };
        },
      };
      stmt.all = vi.fn(async () => ({ results: [] }));
      stmt.first = vi.fn(async () => null);
      stmt.run = vi.fn(async () => ({ success: true }));
      return stmt;
    };
    const mockDb = {
      prepare: vi.fn(createStatement),
      batch: vi.fn(async () => []),
    };
    const mockSession = {
      get: vi.fn(async () => 'admin-user'),
    };
    const images = [
      '/api/upload/first-image.webp',
      '/api/upload/second-image.webp',
      '/api/upload/third-image.webp',
    ];

    const req = new Request('http://localhost/api/products/product-1', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'auth_session=test-session',
      },
      body: JSON.stringify({
        name_en: 'Test Product',
        name_ja: 'テスト商品',
        brand: 'CAT',
        model: '320D',
        price: 'Ask for Price',
        status: 'in_stock',
        yard_id: 'nagoya',
        thumbnail: '/api/upload/stale-sixth-image.webp',
        images,
      }),
    });

    const res = await app.fetch(req, { DB: mockDb, SESSION: mockSession } as any, {} as any);

    expect(res.status).toBe(200);
    const updateStatement = executedStatements.find((statement) =>
      statement.sql.includes('UPDATE products SET')
    );
    expect(updateStatement?.sql).toContain('thumbnail = ?');
    expect(updateStatement?.values).toContain('/api/upload/first-image.webp');
    expect(updateStatement?.values).not.toContain('/api/upload/stale-sixth-image.webp');
  });

  // Regression: the previous `if (data.images)` check conflated "client did
  // not send the key" with "client sent an empty array", and would wipe
  // product_images even when the form just sent a partial update.  The PUT
  // handler now uses `Object.prototype.hasOwnProperty` to distinguish the two
  // cases — a missing key keeps the existing gallery, an explicit [] clears
  // it.  These tests pin both branches so we never silently regress.
  it('keeps the existing product_images when the PUT body omits the images key', async () => {
    const executedStatements: Array<{ sql: string; values: unknown[] }> = [];
    const createStatement = (sql: string) => {
      const stmt: any = {
        bind: (...values: unknown[]) => {
          const statement = { sql, values };
          executedStatements.push(statement);
          return {
            ...statement,
            all: vi.fn(async () => ({ results: [] })),
            first: vi.fn(async () => {
              if (sql.includes('SELECT * FROM categories WHERE slug = ?')) {
                return {
                  id: 'cat-excavator',
                  slug: 'excavator',
                  label_en: 'Excavator',
                  label_ja: '油圧ショベル',
                  sort_order: 0,
                  is_active: 1,
                };
              }
              if (sql.includes('SELECT id, name_en, name_ja, brand, model, year, category, ref_number, url_slug FROM products WHERE id = ?')) {
                return {
                  id: values[0] as string,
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
            run: vi.fn(async () => ({ success: true })),
          };
        },
      };
      stmt.all = vi.fn(async () => ({ results: [] }));
      stmt.first = vi.fn(async () => null);
      stmt.run = vi.fn(async () => ({ success: true }));
      return stmt;
    };
    const mockDb = {
      prepare: vi.fn(createStatement),
      batch: vi.fn(async () => []),
    };
    const mockSession = { get: vi.fn(async () => 'admin-user') };

    const req = new Request('http://localhost/api/products/product-1', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'auth_session=test-session',
      },
      body: JSON.stringify({
        // No `images` key — admin is editing text fields, not the gallery.
        name_en: 'Updated Name',
        status: 'in_stock',
      }),
    });

    const res = await app.fetch(req, { DB: mockDb, SESSION: mockSession } as any, {} as any);
    expect(res.status).toBe(200);

    // No DELETE FROM product_images should be enqueued.
    expect(
      executedStatements.find((s) => s.sql.includes('DELETE FROM product_images'))
    ).toBeUndefined();
  });

  it('clears product_images when the PUT body explicitly sends images: []', async () => {
    const executedStatements: Array<{ sql: string; values: unknown[] }> = [];
    const createStatement = (sql: string) => {
      const stmt: any = {
        bind: (...values: unknown[]) => {
          const statement = { sql, values };
          executedStatements.push(statement);
          return {
            ...statement,
            all: vi.fn(async () => ({ results: [] })),
            first: vi.fn(async () => {
              if (sql.includes('SELECT * FROM categories WHERE slug = ?')) {
                return {
                  id: 'cat-excavator',
                  slug: 'excavator',
                  label_en: 'Excavator',
                  label_ja: '油圧ショベル',
                  sort_order: 0,
                  is_active: 1,
                };
              }
              if (sql.includes('SELECT id, name_en, name_ja, brand, model, year, category, ref_number, url_slug FROM products WHERE id = ?')) {
                return {
                  id: values[0] as string,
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
            run: vi.fn(async () => ({ success: true })),
          };
        },
      };
      stmt.all = vi.fn(async () => ({ results: [] }));
      stmt.first = vi.fn(async () => null);
      stmt.run = vi.fn(async () => ({ success: true }));
      return stmt;
    };
    const mockDb = {
      prepare: vi.fn(createStatement),
      batch: vi.fn(async () => []),
    };
    const mockSession = { get: vi.fn(async () => 'admin-user') };

    const req = new Request('http://localhost/api/products/product-1', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'auth_session=test-session',
      },
      body: JSON.stringify({
        name_en: 'Updated Name',
        status: 'in_stock',
        images: [], // explicit clear
      }),
    });

    const res = await app.fetch(req, { DB: mockDb, SESSION: mockSession } as any, {} as any);
    expect(res.status).toBe(200);

    // An explicit [] MUST run the DELETE so the gallery clears.
    const deleteStatement = executedStatements.find(
      (s) => s.sql.includes('DELETE FROM product_images')
    );
    expect(deleteStatement).toBeDefined();
    expect(deleteStatement?.values).toContain('product-1');
  });
});
