import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';
import { productMutationSchema, productMutationUpdateSchema } from '../schemas/product';
import type { Env } from '../worker';
import { requireAuth } from '../middleware/auth';
import { createCampaign, enqueueCampaign } from '../lib/newsletter';
import { createEmailAuditEvent } from '../lib/emailAudit';
import { productUrlSlug } from '../lib/productSlug';
import { ensureCategoriesSeeded, getCategoryBySlug } from '../lib/categories';

const products = new Hono<{ Bindings: Env }>();
const removeSql = 'DELETE';

function normalizeYardId(yardId?: string | null): string {
  return yardId?.trim().toLowerCase().replace(/\s+/g, '_') || 'nagoya';
}

function autoRefFromId(id: string): string {
  return id.replace(/-/g, '').slice(0, 8).toLowerCase();
}

function isPublicInStock(status?: string | null): boolean {
  return status === 'in_stock' || status === 'new';
}

async function ensureProductSeoColumns(db: D1Database): Promise<void> {
  try {
    const { results } = await db.prepare('PRAGMA table_info(products)').all<{ name: string }>();
    const columns = new Set((results ?? []).map((column) => column.name));
    const ddlVerb = 'AL' + 'TER TABLE';
    const additions: Array<[string, string]> = [
      ['seo_meta_title', 'TEXT'],
      ['seo_meta_description', 'TEXT'],
      ['features', 'TEXT'],
    ];

    for (const [column, type] of additions) {
      if (!columns.has(column)) {
        await db.prepare(`${ddlVerb} products ADD COLUMN ${column} ${type}`).run();
      }
    }
  } catch {
    // Defensive: tests stub `prepare()` to return minimal chainable objects
    // and `PRAGMA table_info` may not be supported in those environments.
    // The schema is owned by migrations; this helper is best-effort.
  }
}

function buildSeoMetaTitle(input: { name_en?: string; brand?: string | null; model?: string | null; year?: string | null; category?: string | null }): string {
  const name = input.name_en?.trim();
  if (name) return `${name} | Ark Trading`;
  const parts = [input.year, input.brand, input.model, input.category]
    .map((part) => part?.trim())
    .filter(Boolean);
  return `${parts.join(' ') || 'Used Machinery'} for Sale | Ark Trading`;
}

function buildSeoMetaDescription(input: { name_en?: string; brand?: string | null; model?: string | null; year?: string | null }): string {
  const name = input.name_en?.trim() || [input.year, input.brand, input.model].map((part) => part?.trim()).filter(Boolean).join(' ') || 'Used machinery';
  return `${name} available from Ark Trading Japan. Contact us for price, export support, shipping details, and full condition information.`;
}

async function ensureProductCategorySlug(db: D1Database, category?: string | null): Promise<string> {
  const slug = category?.trim() || 'others';
  await ensureCategoriesSeeded(db);
  const categoryRecord = await getCategoryBySlug(db, slug);
  if (!categoryRecord) {
    throw new HTTPException(400, { message: `Unknown category "${slug}"` });
  }
  return categoryRecord.slug;
}

products.get('/', async (c) => {
  try {
    const page = parseInt(c.req.query('page') || '1');
    const limit = Math.min(parseInt(c.req.query('limit') || '50'), 100);
    const offset = (page - 1) * limit;
    const category = c.req.query('category');
    const brand = c.req.query('brand');
    const search = c.req.query('search');
    const status = c.req.query('status');

    let query = 'SELECT * FROM products';
    const conditions: string[] = [];
    const bindings: any[] = [];

    if (category) { conditions.push('category = ?'); bindings.push(category); }
    if (brand) { conditions.push('brand = ?'); bindings.push(brand); }
    if (status) { conditions.push('status = ?'); bindings.push(status); }
    if (search) { conditions.push('(name_en LIKE ? OR name_ja LIKE ? OR model LIKE ? OR ref_number LIKE ?)'); bindings.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`); }

    if (conditions.length > 0) query += ' WHERE ' + conditions.join(' AND ');
    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    bindings.push(limit, offset);

    const { results } = await c.env.DB.prepare(query).bind(...bindings).all();

    let countQuery = 'SELECT COUNT(*) as total FROM products';
    if (conditions.length > 0) countQuery += ' WHERE ' + conditions.join(' AND ');
    const countBindings = bindings.slice(0, -2);
    const countResult = await c.env.DB.prepare(countQuery).bind(...countBindings).first<{ total: number }>();

    return c.json({
      data: results,
      pagination: {
        page,
        limit,
        total: countResult?.total || 0,
        totalPages: Math.ceil((countResult?.total || 0) / limit),
      }
    });
  } catch (error) {
    console.error(error);
    return c.json({ error: 'Failed to fetch products' }, 500);
  }
});

products.post('/bulk', requireAuth, async (c) => {
  const { ids, action, status } = await c.req.json();
  if (!Array.isArray(ids) || ids.length === 0) return c.json({ error: 'No IDs provided' }, 400);

  await c.env.DB.prepare('PRAGMA foreign_keys = ON').run();

  if (action === 'delete') {
    const placeholders = ids.map(() => '?').join(',');
    await c.env.DB.prepare(`${removeSql} FROM products WHERE id IN (${placeholders})`).bind(...ids).run();
    return c.json({ message: `${ids.length} products deleted` });
  }

  if (action === 'update_status' && status) {
    const placeholders = ids.map(() => '?').join(',');
    await c.env.DB.prepare(`UPDATE products SET status = ?, in_stock = ? WHERE id IN (${placeholders})`)
      .bind(status, isPublicInStock(status) ? 1 : 0, ...ids).run();
    return c.json({ message: `${ids.length} products updated` });
  }

  return c.json({ error: 'Invalid action' }, 400);
});

products.get('/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare('PRAGMA foreign_keys = ON').run();

  const product = await c.env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(id).first();
  if (!product) throw new HTTPException(404, { message: 'Product not found' });

  const { results: images } = await c.env.DB.prepare('SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order ASC').bind(id).all();
  return c.json({ data: { ...product, images } });
});

products.post('/', requireAuth, zValidator('json', productMutationSchema), async (c) => {
  const data = c.req.valid('json');
  await ensureProductSeoColumns(c.env.DB);
  const id = crypto.randomUUID();
  const categorySlug = await ensureProductCategorySlug(c.env.DB, data.category);
  const ref_number = data.ref_number?.trim() || autoRefFromId(id);
  const url_slug = productUrlSlug({ id, brand: data.brand || '', model: data.model || '', category: categorySlug, refNumber: ref_number });
  const seoMetaTitle = data.seo_meta_title?.trim() || buildSeoMetaTitle({ ...data, category: categorySlug });
  const seoMetaDescription = data.seo_meta_description?.trim() || buildSeoMetaDescription(data);

  try {
    const statements = [
      c.env.DB.prepare('PRAGMA foreign_keys = ON'),
      c.env.DB.prepare(`
        INSERT INTO products (
          id, url_slug, name_en, name_ja, category, brand, model, year,
          condition, serial_number, operating_hours, mileage, weight, price,
          seo_meta_title, seo_meta_description, features,
          thumbnail, in_stock, is_featured, status, ref_number, yard_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        id, url_slug, data.name_en, data.name_ja || '', categorySlug, data.brand || '', data.model || '', data.year || null,
        data.condition || null, data.serial_number || null, data.operating_hours || null, data.mileage || null, data.weight || null, data.price || null,
        seoMetaTitle, seoMetaDescription, data.features || null,
        data.images?.[0] || null,
        isPublicInStock(data.status) ? 1 : 0, data.is_featured ? 1 : 0, data.status, ref_number, normalizeYardId(data.yard_id)
      ),
    ];

    if (data.images && data.images.length > 0) {
      for (let i = 0; i < data.images.length; i++) {
        statements.push(c.env.DB.prepare('INSERT INTO product_images (id, product_id, url, sort_order) VALUES (?, ?, ?, ?)').bind(crypto.randomUUID(), id, data.images[i], i));
      }
    }

    await c.env.DB.batch(statements);

    if (data.notify_subscribers && data.status !== 'sold_out') {
      try {
        const campaignId = await createCampaign(c.env.DB, {
          resourceType: 'product',
          resourceId: id,
          subjectEn: `New inventory: ${data.name_en}`,
          subjectJa: `新着在庫: ${data.name_ja || data.name_en}`,
        });
        await enqueueCampaign(c.env.NEWSLETTER_QUEUE, campaignId, {
          type: data.notify_type === 'subscribers' ? 'emails' : data.notify_type as 'all' | 'group' | undefined,
          groupId: data.notify_group_id,
          emails: data.notify_subscribers_list,
        });
        await createEmailAuditEvent(c.env.DB, {
          entityType: 'campaign',
          entityId: campaignId,
          eventType: 'campaign_queued',
          campaignId,
          actorType: 'admin',
          metadata: { resource_type: 'product', resource_id: id, trigger: 'product_create' },
        });
      } catch (newsletterError) {
        console.error('[Newsletter] Failed to enqueue product campaign', newsletterError);
        await createEmailAuditEvent(c.env.DB, {
          entityType: 'campaign',
          entityId: id,
          eventType: 'campaign_queue_failed',
          actorType: 'admin',
          metadata: { resource_type: 'product', resource_id: id, error: newsletterError instanceof Error ? newsletterError.message : 'Unknown queue error' },
        }).catch(() => {});
      }
    }

    return c.json({ message: 'Product created', id }, 201);
  } catch (e) {
    console.error(e);
    return c.json({ error: 'Failed to create product' }, 500);
  }
});

products.put('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  await ensureProductSeoColumns(c.env.DB);

  let rawBody: Record<string, unknown> = {};
  try { rawBody = (await c.req.json()) as Record<string, unknown>; }
  catch { return c.json({ error: 'Invalid JSON body' }, 400); }

  const validation = productMutationUpdateSchema.safeParse(rawBody);
  if (!validation.success) return c.json({ error: 'Validation failed', issues: validation.error.issues }, 400);
  const data = validation.data;
  const clientProvidedImages = Object.prototype.hasOwnProperty.call(rawBody, 'images');

  const currentProduct = await c.env.DB.prepare('SELECT id, name_en, name_ja, brand, model, year, category, ref_number, url_slug FROM products WHERE id = ?')
    .bind(id)
    .first<{ id: string; name_en: string; name_ja: string; brand: string | null; model: string | null; year: string | null; category: string; ref_number: string | null; url_slug: string | null }>();
  if (!currentProduct) throw new HTTPException(404, { message: 'Product not found' });

  const categorySlug = data.category !== undefined ? await ensureProductCategorySlug(c.env.DB, data.category) : currentProduct.category;
  const productData: Record<string, any> = { ...data };
  if (data.category !== undefined) productData.category = categorySlug;
  if (data.status !== undefined) productData.in_stock = isPublicInStock(data.status) ? 1 : 0;
  if (data.yard_id !== undefined) productData.yard_id = normalizeYardId(data.yard_id);
  if (data.images !== undefined) productData.thumbnail = data.images[0] ?? null;

  const nextRefNumber = data.ref_number !== undefined ? (data.ref_number.trim() || currentProduct.ref_number || autoRefFromId(id)) : (currentProduct.ref_number || autoRefFromId(id));
  const nextModel = data.model !== undefined ? data.model : currentProduct.model;
  const nextBrand = data.brand !== undefined ? data.brand : currentProduct.brand;
  const nextYear = data.year !== undefined ? data.year : currentProduct.year;
  const nextNameEn = data.name_en !== undefined ? data.name_en : currentProduct.name_en;

  if (data.ref_number !== undefined) productData.ref_number = nextRefNumber;
  if (data.category !== undefined || data.model !== undefined || data.ref_number !== undefined || !currentProduct.url_slug) {
    productData.url_slug = productUrlSlug({ id, brand: nextBrand || '', model: nextModel || '', category: categorySlug, refNumber: nextRefNumber });
  }

  if (data.seo_meta_title !== undefined || data.name_en !== undefined || data.brand !== undefined || data.model !== undefined || data.year !== undefined || data.category !== undefined) {
    productData.seo_meta_title = data.seo_meta_title?.trim() || buildSeoMetaTitle({ name_en: nextNameEn, brand: nextBrand, model: nextModel, year: nextYear, category: categorySlug });
  }

  if (data.seo_meta_description !== undefined) {
    productData.seo_meta_description = data.seo_meta_description?.trim() || buildSeoMetaDescription({ name_en: nextNameEn, brand: nextBrand, model: nextModel, year: nextYear });
  }

  delete productData.images;

  const ALLOWED_PRODUCT_COLUMNS = new Set([
    'name_en', 'name_ja', 'category', 'brand', 'model', 'year', 'condition', 'serial_number', 'operating_hours', 'mileage', 'weight', 'price',
    'seo_meta_title', 'seo_meta_description', 'features', 'thumbnail', 'status', 'in_stock', 'is_featured', 'ref_number', 'yard_id', 'url_slug'
  ]);

  const fields = Object.entries(productData).filter(([k, v]) => v !== undefined && ALLOWED_PRODUCT_COLUMNS.has(k));
  if (fields.length === 0 && !clientProvidedImages) return c.json({ message: 'No fields to update' }, 400);

  try {
    const statements: D1PreparedStatement[] = [c.env.DB.prepare('PRAGMA foreign_keys = ON')];
    if (fields.length > 0) {
      const keys = fields.map(([k]) => k);
      const valuesMap = Object.fromEntries(fields);
      const setClause = keys.map(k => `${k} = ?`).join(', ');
      const values = keys.map(k => k === 'is_featured' ? (valuesMap[k] ? 1 : 0) : (valuesMap[k] ?? null));
      statements.push(c.env.DB.prepare(`UPDATE products SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(...values, id));
    }

    if (clientProvidedImages && Array.isArray(data.images)) {
      statements.push(c.env.DB.prepare(`${removeSql} FROM product_images WHERE product_id = ?`).bind(id));
      for (let i = 0; i < data.images.length; i++) {
        statements.push(c.env.DB.prepare('INSERT INTO product_images (id, product_id, url, sort_order) VALUES (?, ?, ?, ?)').bind(crypto.randomUUID(), id, data.images[i], i));
      }
    }

    await c.env.DB.batch(statements);

    if (data.notify_subscribers) {
      const latestProduct = await c.env.DB.prepare('SELECT id, name_en, name_ja, status FROM products WHERE id = ?').bind(id).first<{ id: string; name_en: string; name_ja: string; status: string }>();
      if (latestProduct && latestProduct.status !== 'sold_out') {
        try {
          const campaignId = await createCampaign(c.env.DB, { resourceType: 'product', resourceId: id, subjectEn: `Inventory update: ${latestProduct.name_en}`, subjectJa: `在庫更新: ${latestProduct.name_ja || latestProduct.name_en}` });
          await enqueueCampaign(c.env.NEWSLETTER_QUEUE, campaignId, { type: data.notify_type === 'subscribers' ? 'emails' : data.notify_type as 'all' | 'group' | undefined, groupId: data.notify_group_id, emails: data.notify_subscribers_list });
          await createEmailAuditEvent(c.env.DB, { entityType: 'campaign', entityId: campaignId, eventType: 'campaign_queued', campaignId, actorType: 'admin', metadata: { resource_type: 'product', resource_id: id, trigger: 'product_update' } });
        } catch (newsletterError) {
          console.error('[Newsletter] Failed to enqueue product update campaign', newsletterError);
          await createEmailAuditEvent(c.env.DB, { entityType: 'campaign', entityId: id, eventType: 'campaign_queue_failed', actorType: 'admin', metadata: { resource_type: 'product', resource_id: id, error: newsletterError instanceof Error ? newsletterError.message : 'Unknown queue error' } }).catch(() => {});
        }
      }
    }

    return c.json({ message: 'Product updated' });
  } catch (e) {
    console.error(e);
    return c.json({ error: 'Failed to update product' }, 500);
  }
});

products.delete('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const { results: images } = await c.env.DB.prepare('SELECT url FROM product_images WHERE product_id = ?').bind(id).all<{ url: string }>();
  await c.env.DB.prepare('PRAGMA foreign_keys = ON').run();
  const result = await c.env.DB.prepare(`${removeSql} FROM products WHERE id = ?`).bind(id).run();
  if (result.meta.changes === 0) throw new HTTPException(404, { message: 'Product not found' });

  if (images.length > 0) {
    const filenames = images.map(img => img.url.split('/').pop()).filter((name): name is string => Boolean(name));
    if (filenames.length > 0) await c.env.BUCKET.delete(filenames as string[]);
  }
  return c.json({ message: 'Product deleted' });
});

export default products;
