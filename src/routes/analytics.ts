import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { Env } from '../worker';
import { requireAuth } from '../middleware/auth';

const app = new Hono<{ Bindings: Env }>();

app.options('/track', (c) => {
  return c.body(null, 204);
});

// POST /api/analytics/track
// Called by the frontend layout transparently
app.post('/track', async (c) => {
  let isNewVisitor = false;
  try {
    const body = await c.req.json();
    isNewVisitor = body.isNewVisitor === true;
  } catch (e) {
    // Ignore JSON parsing errors for old clients
  }

  // We can't access `req.cf` in local dev easily unless we pass it specifically, but cloudflare adds it on deployed workers.
  const country = (c.req.raw as any).cf?.country || 'Unknown';
  const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const id = `${date}-${country}`;

  try {
    const visitorIncrement = isNewVisitor ? 1 : 0;
    // Upsert equivalent using SQLite ON CONFLICT
    await c.env.DB.prepare(
      `INSERT INTO site_analytics (id, date, country, views, visitors) 
       VALUES (?, ?, ?, 1, ?) 
       ON CONFLICT(date, country) DO UPDATE SET views = views + 1, visitors = visitors + ?`
    ).bind(id, date, country, visitorIncrement, visitorIncrement).run();
  } catch (err) {
    if ((err as Error).message.includes('no such table')) {
      // Ignore if dev db hasn't migrated yet.
      console.warn('Analytics mapping failed - DB table probably missing local');
    } else {
      console.error('Analytics tracking error:', err);
    }
  }

  return c.json({ success: true, country });
});

// GET /api/analytics/admin/summary
app.get('/admin/summary', requireAuth, async (c) => {
  // Top 10 Countries all time
  const topCountriesRes = await c.env.DB.prepare(
    `SELECT country, SUM(views) as views, SUM(visitors) as visitors FROM site_analytics 
     GROUP BY country ORDER BY views DESC LIMIT 10`
  ).all();

  // Last 30 days views
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const dateStr = thirtyDaysAgo.toISOString().split('T')[0];

  const dailyViewsRes = await c.env.DB.prepare(
    `SELECT date, SUM(views) as views, SUM(visitors) as visitors FROM site_analytics 
     WHERE date >= ? 
     GROUP BY date ORDER BY date ASC`
  ).bind(dateStr).all();

  return c.json({
    topCountries: topCountriesRes.results,
    dailyViews: dailyViewsRes.results
  });
});

export default app;
