import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { Env } from '../worker';
import { requireAuth } from '../middleware/auth';
import { getSiteSettings, invalidateSiteSettingsCache } from '../lib/siteSettings';

const updateSettingsSchema = z.object({
  locale: z.string().min(1).default('*'),
  values: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
});

const settings = new Hono<{ Bindings: Env }>();

settings.get('/public', async (c) => {
  const locale = c.req.query('locale') || '*';
  const values = await getSiteSettings(c.env.DB, locale);
  return c.json({ settings: values });
});

settings.get('/admin', requireAuth, async (c) => {
  const locale = c.req.query('locale') || '*';
  const values = await getSiteSettings(c.env.DB, locale);
  return c.json({ settings: values });
});

settings.put('/admin', requireAuth, zValidator('json', updateSettingsSchema), async (c) => {
  const { locale, values } = c.req.valid('json');
  const entries = Object.entries(values);

  if (entries.length === 0) {
    return c.json({ success: true });
  }

  await c.env.DB.batch(
    entries.map(([key, value]) =>
      c.env.DB.prepare(
        `
          INSERT INTO site_settings (scope, locale, key, value)
          VALUES ('global', ?, ?, ?)
          ON CONFLICT(scope, locale, key)
          DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
        `,
      ).bind(locale, key, JSON.stringify(value)),
    ),
  );

  invalidateSiteSettingsCache(locale);

  return c.json({ success: true });
});

export default settings;
