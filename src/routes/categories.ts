import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Env } from '../worker';
import { requireAuth } from '../middleware/auth';
import {
  createCategory,
  deleteCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
} from '../lib/categories';

const slugSchema = z
  .string()
  .min(1, 'Slug is required')
  .max(60)
  .regex(/^[a-z0-9_]+$/, 'Slug can only contain lowercase letters, numbers, and underscores');

const categorySchema = z.object({
  slug: slugSchema,
  label_en: z.string().min(1, 'English label is required').max(120),
  label_ja: z.string().min(1, 'Japanese label is required').max(120),
  sort_order: z.number().int().optional().default(100),
  is_active: z.boolean().optional().default(true),
});

const categoryUpdateSchema = categorySchema.partial();

const categories = new Hono<{ Bindings: Env }>();

// Public: list active categories (for site filter dropdowns, etc.)
categories.get('/', async (c) => {
  const { ensureCategoriesSeeded } = await import('../lib/categories');
  await ensureCategoriesSeeded(c.env.DB);
  const { getActiveCategories } = await import('../lib/categories');
  const rows = await getActiveCategories(c.env.DB);
  return c.json({ data: rows });
});

// Admin: list all categories (including inactive) for the management page
categories.get('/admin/all', requireAuth, async (c) => {
  const rows = await getAllCategories(c.env.DB);
  return c.json({ data: rows });
});

// Admin: get single category by id
categories.get('/admin/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const row = await getCategoryById(c.env.DB, id);
  if (!row) throw new HTTPException(404, { message: 'Category not found' });
  return c.json({ data: row });
});

// Admin: create
categories.post('/', requireAuth, zValidator('json', categorySchema), async (c) => {
  const data = c.req.valid('json');
  try {
    const created = await createCategory(c.env.DB, data);
    return c.json({ data: created }, 201);
  } catch (err: any) {
    const message = err?.message || 'Failed to create category';
    throw new HTTPException(400, { message });
  }
});

// Admin: update
categories.put('/:id', requireAuth, zValidator('json', categoryUpdateSchema), async (c) => {
  const id = c.req.param('id');
  const data = c.req.valid('json');
  try {
    const updated = await updateCategory(c.env.DB, id, data);
    return c.json({ data: updated });
  } catch (err: any) {
    const message = err?.message || 'Failed to update category';
    if (message.includes('not found')) {
      throw new HTTPException(404, { message });
    }
    throw new HTTPException(400, { message });
  }
});

// Admin: delete (refuses if any product is using the slug)
categories.delete('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const result = await deleteCategory(c.env.DB, id);
  if (!result.deleted && result.inUse > 0) {
    throw new HTTPException(
      409,
      { message: `Cannot delete: ${result.inUse} product(s) still use this category.` },
    );
  }
  if (!result.deleted) {
    throw new HTTPException(404, { message: 'Category not found' });
  }
  return c.json({ message: 'Deleted' });
});

export default categories;
