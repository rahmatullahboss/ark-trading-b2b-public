import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { Env } from '../worker';
import { requireAuth } from '../middleware/auth';

const yardSchema = z.object({
  name: z.string().min(1, 'Yard name is required').max(100),
});

export const yards = new Hono<{ Bindings: Env }>();

// GET all yards
yards.get('/', async (c) => {
  try {
    const { results } = await c.env.DB.prepare('SELECT * FROM yards ORDER BY name ASC').all();
    return c.json({ data: results });
  } catch (e) {
    console.error(e);
    return c.json({ error: 'Failed to fetch yards' }, 500);
  }
});

// POST to create a new yard
yards.post('/', requireAuth, zValidator('json', yardSchema), async (c) => {
  const { name } = c.req.valid('json');

  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  try {
    await c.env.DB.prepare('INSERT OR IGNORE INTO yards (id, name) VALUES (?, ?)').bind(id, name).run();
    return c.json({ message: 'Yard created', id, name }, 201);
  } catch (e) {
    console.error(e);
    return c.json({ error: 'Failed to create yard' }, 500);
  }
});
