import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';
import type { D1PreparedStatement } from '@cloudflare/workers-types';
import type { Env } from '../worker';
import { requireAuth } from '../middleware/auth';
import { gallerySchema, galleryUpdateSchema } from '../schemas/gallery';
import { deleteUploadKeys, diffRemovedUploadKeys, extractUploadKeys } from '../lib/uploadCleanup';

const ALLOWED_GALLERY_COLUMNS = new Set([
  'slug',
  'title_en',
  'title_ja',
  'description_en',
  'description_ja',
  'status',
]);

const gallery = new Hono<{ Bindings: Env }>();

gallery.get('/admin/all', requireAuth, async (c) => {
  // Single query to get all galleries
  const { results: galleryRows } = await c.env.DB.prepare(`
    SELECT g.*
    FROM galleries g
    ORDER BY g.created_at DESC
  `).all();

  if (!galleryRows?.length) {
    return c.json({ data: [] });
  }

  // Single query to get ALL images for all galleries (eliminates N+1)
  const galleryIds = galleryRows.map((g: any) => g.id);
  const placeholders = galleryIds.map(() => '?').join(',');
  const { results: allImages } = await c.env.DB.prepare(
    `SELECT * FROM gallery_images WHERE gallery_id IN (${placeholders}) ORDER BY sort_order ASC`
  ).bind(...galleryIds).all();

  // Group images by gallery_id
  const imagesByGallery = new Map<string, any[]>();
  for (const img of allImages ?? []) {
    const gid = (img as any).gallery_id;
    if (!imagesByGallery.has(gid)) imagesByGallery.set(gid, []);
    imagesByGallery.get(gid)!.push(img);
  }

  const galleries = galleryRows.map((album: any) => {
    const images = imagesByGallery.get(album.id) ?? [];
    return {
      ...album,
      cover_image: images[0]?.url ?? null,
      photo_count: images.length,
      images,
    };
  });

  return c.json({ data: galleries });
});

// Admin: GET single gallery by ID (including drafts, with images)
gallery.get('/admin/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const album = await c.env.DB.prepare(
    'SELECT * FROM galleries WHERE id = ?'
  ).bind(id).first();
  if (!album) throw new HTTPException(404, { message: 'Gallery not found' });

  const { results: images } = await c.env.DB.prepare(
    'SELECT * FROM gallery_images WHERE gallery_id = ? ORDER BY sort_order ASC'
  ).bind(id).all();

  return c.json({ data: { ...album, images } });
});

gallery.get('/', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(`
      SELECT
        g.*,
        (
          SELECT gi.url
          FROM gallery_images gi
          WHERE gi.gallery_id = g.id
          ORDER BY gi.sort_order ASC
          LIMIT 1
        ) AS cover_image,
        (
          SELECT COUNT(*)
          FROM gallery_images gi
          WHERE gi.gallery_id = g.id
        ) AS photo_count
      FROM galleries g
      WHERE g.status = 'published'
      ORDER BY g.created_at DESC
      LIMIT 100
    `).all();

    return c.json({ data: results });
  } catch (error) {
    console.error(error);
    return c.json({ error: 'Failed to fetch gallery albums' }, 500);
  }
});

gallery.get('/:slug', async (c) => {
  const slug = c.req.param('slug');
  const album = await c.env.DB.prepare(`
    SELECT
      g.*,
      (
        SELECT gi.url
        FROM gallery_images gi
        WHERE gi.gallery_id = g.id
        ORDER BY gi.sort_order ASC
        LIMIT 1
      ) AS cover_image,
      (
        SELECT COUNT(*)
        FROM gallery_images gi
        WHERE gi.gallery_id = g.id
      ) AS photo_count
    FROM galleries g
    WHERE g.slug = ? AND g.status = 'published'
  `).bind(slug).first();

  if (!album) throw new HTTPException(404, { message: 'Gallery not found' });

  const { results: images } = await c.env.DB.prepare(
    'SELECT * FROM gallery_images WHERE gallery_id = ? ORDER BY sort_order ASC'
  ).bind((album as any).id).all();

  return c.json({ data: { ...album, images } });
});

gallery.post('/', requireAuth, zValidator('json', gallerySchema), async (c) => {
  const data = c.req.valid('json');
  const id = crypto.randomUUID();

  const statements = [
    c.env.DB.prepare(`
      INSERT INTO galleries (
        id, slug, title_en, title_ja, description_en, description_ja, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(
      id,
      data.slug,
      data.title_en,
      data.title_ja,
      data.description_en || null,
      data.description_ja || null,
      data.status,
    ),
  ];

  for (let i = 0; i < data.images.length; i++) {
    statements.push(
      c.env.DB.prepare('INSERT INTO gallery_images (id, gallery_id, url, sort_order) VALUES (?, ?, ?, ?)')
        .bind(crypto.randomUUID(), id, data.images[i], i)
    );
  }

  try {
    await c.env.DB.batch(statements);
  } catch (err) {
    console.error('[Gallery POST]', err);
    throw new HTTPException(500, { message: 'Failed to create gallery' });
  }
  return c.json({ message: 'Gallery created', id }, 201);
});

gallery.put('/:id', requireAuth, zValidator('json', galleryUpdateSchema), async (c) => {
  const id = c.req.param('id');
  const data = c.req.valid('json');
  const existing = await c.env.DB.prepare(
    'SELECT id, description_en, description_ja FROM galleries WHERE id = ?'
  ).bind(id).first<{ id: string; description_en: string | null; description_ja: string | null }>();

  if (!existing) {
    throw new HTTPException(404, { message: 'Gallery not found' });
  }

  const { results: existingImages } = await c.env.DB.prepare(
    'SELECT url FROM gallery_images WHERE gallery_id = ? ORDER BY sort_order ASC'
  ).bind(id).all<{ url: string }>();

  const productData: Record<string, any> = { ...data };
  delete productData.images;

  const fields = Object.entries(productData).filter(
    ([k, v]) => v !== undefined && ALLOWED_GALLERY_COLUMNS.has(k)
  );

  if (fields.length === 0 && !data.images) throw new HTTPException(400, { message: 'No valid fields to update' });

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare('PRAGMA foreign_keys = ON'),
  ];

  if (fields.length > 0) {
    const sets = fields.map(([k]) => `${k} = ?`).join(', ');
    const values = fields.map(([_, v]) => v);

    statements.push(
      c.env.DB.prepare(`UPDATE galleries SET ${sets}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
        .bind(...values, id)
    );
  }

  if (data.images) {
    statements.push(
      c.env.DB.prepare('DELETE FROM gallery_images WHERE gallery_id = ?').bind(id)
    );
    for (let i = 0; i < data.images.length; i++) {
      statements.push(
        c.env.DB.prepare('INSERT INTO gallery_images (id, gallery_id, url, sort_order) VALUES (?, ?, ?, ?)')
          .bind(crypto.randomUUID(), id, data.images[i], i)
      );
    }
  }

  await c.env.DB.batch(statements);
  const removedKeys = diffRemovedUploadKeys(
    [
      existing.description_en,
      existing.description_ja,
      ...(existingImages ?? []).map((image) => image.url),
    ],
    [
      data.description_en ?? existing.description_en,
      data.description_ja ?? existing.description_ja,
      ...(data.images ?? (existingImages ?? []).map((image) => image.url)),
    ],
  );
  await Promise.allSettled(removedKeys.map((key) => c.env.BUCKET.delete(key)));

  return c.json({ message: 'Updated' });
});

gallery.delete('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const existingGallery = await c.env.DB.prepare(
    'SELECT description_en, description_ja FROM galleries WHERE id = ?'
  ).bind(id).first<{ description_en: string | null; description_ja: string | null }>();

  if (!existingGallery) {
    throw new HTTPException(404, { message: 'Gallery not found' });
  }

  // Fetch image URLs before deleting so we can clean up R2
  const { results: images } = await c.env.DB.prepare(
    'SELECT url FROM gallery_images WHERE gallery_id = ?'
  ).bind(id).all<{ url: string }>();

  const result = await c.env.DB.prepare('DELETE FROM galleries WHERE id = ?').bind(id).run();
  if (result.meta.changes === 0) {
    throw new HTTPException(404, { message: 'Gallery not found' });
  }

  await deleteUploadKeys(c.env.BUCKET, extractUploadKeys(
    existingGallery.description_en,
    existingGallery.description_ja,
    ...(images ?? []).map((img) => img.url),
  ));

  return c.json({ message: 'Deleted' });
});

export default gallery;
