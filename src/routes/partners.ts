import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Env } from '../worker';
import { requireAuth } from '../middleware/auth';

const partnerLogoUrlSchema = z.string().trim().refine((value) => {
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  return z.string().url().safeParse(value).success;
}, { message: 'A valid logo URL is required' });

const partnerSchema = z.object({
  name: z.string().min(1, 'Partner name required'),
  logo_url: partnerLogoUrlSchema,
  link_url: z.string().url({ message: 'A valid link URL is required' }),
  sort_order: z.number().int().default(0),
  is_active: z.boolean().default(true),
});

const ALLOWED_PARTNER_COLUMNS = new Set([
  'name', 'logo_url', 'link_url', 'sort_order', 'is_active',
]);

const partners = new Hono<{ Bindings: Env }>();

// Public: GET all active partners
partners.get('/', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      "SELECT id, name, logo_url, link_url, sort_order FROM partners WHERE is_active = 1 ORDER BY sort_order ASC, created_at DESC LIMIT 100"
    ).all();
    return c.json({ data: results });
  } catch (error) {
    console.error(error);
    return c.json({ error: 'Failed to fetch partners' }, 500);
  }
});

// Admin: GET all partners (including inactive)
partners.get('/admin/all', requireAuth, async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM partners ORDER BY sort_order ASC, created_at DESC'
  ).all();
  return c.json({ data: results });
});

// Admin: GET single partner
partners.get('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const partner = await c.env.DB.prepare(
    "SELECT * FROM partners WHERE id = ?"
  ).bind(id).first();
  if (!partner) throw new HTTPException(404, { message: 'Partner not found' });
  return c.json({ data: partner });
});

// Admin: Create partner
partners.post('/', requireAuth, zValidator('json', partnerSchema), async (c) => {
  const data = c.req.valid('json');
  const id = crypto.randomUUID();

  try {
    await c.env.DB.prepare(
      'INSERT INTO partners (id, name, logo_url, link_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(id, data.name, data.logo_url, data.link_url, data.sort_order, data.is_active ? 1 : 0).run();
  } catch (err) {
    console.error('[Partner POST]', err);
    throw new HTTPException(500, { message: 'Failed to create partner' });
  }

  return c.json({ data: { id, ...data } }, 201);
});

// Admin: Update partner
partners.put('/:id', requireAuth, zValidator('json', partnerSchema.partial()), async (c) => {
  const id = c.req.param('id');
  const data = c.req.valid('json');

  const fields = Object.entries(data).filter(
    ([k, v]) => v !== undefined && ALLOWED_PARTNER_COLUMNS.has(k)
  );
  if (fields.length === 0) throw new HTTPException(400, { message: 'No valid fields to update' });

  const sets = fields.map(([k]) => `${k} = ?`).join(', ');
  const values = fields.map(([k, v]) => {
     if (k === 'is_active') return v ? 1 : 0;
     return v;
  });

  const result = await c.env.DB.prepare(`UPDATE partners SET ${sets}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
    .bind(...values, id).run();

  if (result.meta.changes === 0) {
    throw new HTTPException(404, { message: 'Partner not found' });
  }

  return c.json({ message: 'Updated' });
});

// Admin: Delete partner
partners.delete('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const result = await c.env.DB.prepare('DELETE FROM partners WHERE id = ?').bind(id).run();
  if (result.meta.changes === 0) {
    throw new HTTPException(404, { message: 'Partner not found' });
  }
  return c.json({ message: 'Deleted' });
});

export default partners;
