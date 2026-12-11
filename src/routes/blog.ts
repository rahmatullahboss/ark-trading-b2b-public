import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Env } from '../worker';
import { requireAuth } from '../middleware/auth';
import { createCampaign, enqueueCampaign } from '../lib/newsletter';
import { createEmailAuditEvent } from '../lib/emailAudit';
import { deleteUploadKeys, diffRemovedUploadKeys, extractUploadKeys } from '../lib/uploadCleanup';

const blogSchema = z.object({
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase with hyphens'),
  title_en: z.string().min(1, 'English title required'),
  title_ja: z.string().min(1, 'Japanese title required'),
  content_en: z.string().min(1, 'English content required'),
  content_ja: z.string().min(1, 'Japanese content required'),
  status: z.enum(['draft', 'published']).default('draft'),
  thumbnail: z.string().optional(),
  notify_subscribers: z.boolean().optional().default(false),
});

// Fix #2: Whitelist of allowed column names to prevent SQL injection
const ALLOWED_BLOG_COLUMNS = new Set([
  'slug', 'title_en', 'title_ja', 'content_en', 'content_ja', 'status', 'thumbnail',
]);

const blog = new Hono<{ Bindings: Env }>();

// Fix #6: Admin routes MUST be defined BEFORE /:slug to prevent route shadowing
// Admin: GET all posts (including drafts)
blog.get('/admin/all', requireAuth, async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM blog_posts ORDER BY created_at DESC'
  ).all();
  return c.json({ data: results });
});

// Admin: GET single post by ID (including drafts)
blog.get('/admin/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const post = await c.env.DB.prepare(
    'SELECT * FROM blog_posts WHERE id = ?'
  ).bind(id).first();
  if (!post) throw new HTTPException(404, { message: 'Post not found' });
  return c.json({ data: post });
});

// Public: GET all published posts
blog.get('/', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      "SELECT id, slug, title_en, title_ja, status, thumbnail, created_at FROM blog_posts WHERE status = 'published' ORDER BY created_at DESC LIMIT 100"
    ).all();
    return c.json({ data: results });
  } catch (error) {
    console.error(error);
    return c.json({ error: 'Failed to fetch blog posts' }, 500);
  }
});

// Fix #3: Public slug endpoint now filters by published status only
blog.get('/:slug', async (c) => {
  const slug = c.req.param('slug');
  const post = await c.env.DB.prepare(
    "SELECT * FROM blog_posts WHERE slug = ? AND status = 'published'"
  ).bind(slug).first();
  if (!post) throw new HTTPException(404, { message: 'Post not found' });
  return c.json({ data: post });
});

// Admin: Create post
blog.post('/', requireAuth, zValidator('json', blogSchema), async (c) => {
  const data = c.req.valid('json');
  const id = crypto.randomUUID();

  try {
    await c.env.DB.prepare(
      'INSERT INTO blog_posts (id, slug, title_en, title_ja, content_en, content_ja, status, thumbnail) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(id, data.slug, data.title_en, data.title_ja, data.content_en, data.content_ja, data.status, data.thumbnail || null).run();
  } catch (err: any) {
    if (err?.message?.includes('UNIQUE constraint failed') || err?.message?.includes('slug')) {
      throw new HTTPException(409, { message: `A blog post with slug "${data.slug}" already exists` });
    }
    console.error('[Blog POST]', err);
    throw new HTTPException(500, { message: 'Failed to create blog post' });
  }

  if (data.notify_subscribers && data.status === 'published') {
    try {
      const campaignId = await createCampaign(c.env.DB, {
        resourceType: 'blog',
        resourceId: id,
        subjectEn: `New update: ${data.title_en}`,
        subjectJa: `最新情報: ${data.title_ja}`,
      });
      await enqueueCampaign(c.env.NEWSLETTER_QUEUE, campaignId);
      await createEmailAuditEvent(c.env.DB, {
        entityType: 'campaign',
        entityId: campaignId,
        eventType: 'campaign_queued',
        campaignId,
        actorType: 'admin',
        metadata: {
          resource_type: 'blog',
          resource_id: id,
          trigger: 'blog_create',
        },
      });
    } catch (newsletterError) {
      console.error('[Newsletter] Failed to enqueue blog campaign', newsletterError);
      await createEmailAuditEvent(c.env.DB, {
        entityType: 'campaign',
        entityId: id,
        eventType: 'campaign_queue_failed',
        actorType: 'admin',
        metadata: {
          resource_type: 'blog',
          resource_id: id,
          error: newsletterError instanceof Error ? newsletterError.message : 'Unknown queue error',
        },
      }).catch(() => {});
    }
  }

  return c.json({ data: { id, ...data } }, 201);
});

// Fix #2: Admin Update — whitelist column names to prevent SQL injection
blog.put('/:id', requireAuth, zValidator('json', blogSchema.partial()), async (c) => {
  const id = c.req.param('id');
  const data = c.req.valid('json');
  const existingPost = await c.env.DB.prepare(
    'SELECT thumbnail, content_en, content_ja FROM blog_posts WHERE id = ?'
  ).bind(id).first<{ thumbnail: string | null; content_en: string | null; content_ja: string | null }>();

  if (!existingPost) {
    throw new HTTPException(404, { message: 'Blog post not found' });
  }

  const fields = Object.entries(data).filter(
    ([k, v]) => v !== undefined && ALLOWED_BLOG_COLUMNS.has(k)
  );
  if (fields.length === 0) throw new HTTPException(400, { message: 'No valid fields to update' });

  const sets = fields.map(([k]) => `${k} = ?`).join(', ');
  const values = fields.map(([_, v]) => v);

  const result = await c.env.DB.prepare(`UPDATE blog_posts SET ${sets}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
    .bind(...values, id).run();

  if (result.meta.changes === 0) {
    throw new HTTPException(404, { message: 'Blog post not found' });
  }

  const removedKeys = diffRemovedUploadKeys(
    [existingPost.thumbnail, existingPost.content_en, existingPost.content_ja],
    [
      data.thumbnail ?? existingPost.thumbnail,
      data.content_en ?? existingPost.content_en,
      data.content_ja ?? existingPost.content_ja,
    ],
  );
  await Promise.allSettled(removedKeys.map((key) => c.env.BUCKET.delete(key)));

  if (data.notify_subscribers) {
    const latestPost = await c.env.DB.prepare(
      `
        SELECT id, title_en, title_ja, status
        FROM blog_posts
        WHERE id = ?
      `
    ).bind(id).first<{ id: string; title_en: string; title_ja: string; status: string }>();

    if (latestPost && latestPost.status === 'published') {
      try {
        const campaignId = await createCampaign(c.env.DB, {
          resourceType: 'blog',
          resourceId: id,
          subjectEn: `Update: ${latestPost.title_en}`,
          subjectJa: `更新情報: ${latestPost.title_ja}`,
        });
        await enqueueCampaign(c.env.NEWSLETTER_QUEUE, campaignId);
        await createEmailAuditEvent(c.env.DB, {
          entityType: 'campaign',
          entityId: campaignId,
          eventType: 'campaign_queued',
          campaignId,
          actorType: 'admin',
          metadata: {
            resource_type: 'blog',
            resource_id: id,
            trigger: 'blog_update',
          },
        });
      } catch (newsletterError) {
        console.error('[Newsletter] Failed to enqueue blog update campaign', newsletterError);
        await createEmailAuditEvent(c.env.DB, {
          entityType: 'campaign',
          entityId: id,
          eventType: 'campaign_queue_failed',
          actorType: 'admin',
          metadata: {
            resource_type: 'blog',
            resource_id: id,
            error: newsletterError instanceof Error ? newsletterError.message : 'Unknown queue error',
          },
        }).catch(() => {});
      }
    }
  }

  return c.json({ message: 'Updated' });
});

// Admin: Delete post
blog.delete('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const existingPost = await c.env.DB.prepare(
    'SELECT thumbnail, content_en, content_ja FROM blog_posts WHERE id = ?'
  ).bind(id).first<{ thumbnail: string | null; content_en: string | null; content_ja: string | null }>();

  if (!existingPost) {
    throw new HTTPException(404, { message: 'Blog post not found' });
  }

  const result = await c.env.DB.prepare('DELETE FROM blog_posts WHERE id = ?').bind(id).run();
  if (result.meta.changes === 0) {
    throw new HTTPException(404, { message: 'Blog post not found' });
  }

  await deleteUploadKeys(c.env.BUCKET, extractUploadKeys(
    existingPost.thumbnail,
    existingPost.content_en,
    existingPost.content_ja,
  ));

  return c.json({ message: 'Deleted' });
});

export default blog;
