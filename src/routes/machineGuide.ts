import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';
import type { D1PreparedStatement } from '@cloudflare/workers-types';
import type { Env } from '../worker';
import { requireAuth } from '../middleware/auth';
import {
  machineGuideCreateSchema,
  machineGuideUpdateSchema,
} from '../schemas/machineGuide';

const ALLOWED_COLUMNS = new Set([
  'slug',
  'brand',
  'type',
  'model_series',
  'model_number',
  'weight_class',
  'production_years',
  'export_from',
  'title_en',
  'title_ja',
  'description_en',
  'description_ja',
  'meta_title_en',
  'meta_title_ja',
  'meta_description_en',
  'meta_description_ja',
  'status',
  'published_at',
]);

const machineGuide = new Hono<{ Bindings: Env }>();

function newId(): string {
  return crypto.randomUUID();
}

function parseJsonValue<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed == null ? fallback : parsed as T;
  } catch {
    return fallback;
  }
}

function normalizeRelatedIds(ids: string[] | undefined, currentId: string): string[] {
  return Array.from(new Set((ids ?? []).map((id) => id.trim()).filter((id) => id && id !== currentId)));
}

// ── Public list (no auth) ────────────────────────────────────────────────────

machineGuide.get('/', async (c) => {
  const page = Math.max(parseInt(c.req.query('page') ?? '1', 10) || 1, 1);
  const pageSize = Math.min(
    Math.max(parseInt(c.req.query('pageSize') ?? '24', 10) || 24, 1),
    100
  );
  const brand = c.req.query('brand') ?? undefined;
  const type = c.req.query('type') ?? undefined;

  const filters: string[] = ["status = 'published'"];
  const binds: (string | number)[] = [];
  if (brand) {
    filters.push('brand = ?');
    binds.push(brand);
  }
  if (type) {
    filters.push('type = ?');
    binds.push(type);
  }
  const where = `WHERE ${filters.join(' AND ')}`;
  const offset = (page - 1) * pageSize;

  const { results } = await c.env.DB.prepare(
    `SELECT g.id, g.slug, g.brand, g.type, g.title_en, g.title_ja, g.status, g.published_at,
            (SELECT url FROM machine_guide_images WHERE guide_id = g.id ORDER BY sort_order ASC LIMIT 1) AS cover_image,
            COUNT(*) OVER () AS total
     FROM machine_guides g
     ${where}
     ORDER BY published_at DESC
     LIMIT ? OFFSET ?`
  )
    .bind(...binds, pageSize, offset)
    .all<any>();

  const items = (results ?? []).map((row: any) => ({
    id: row.id,
    slug: row.slug,
    brand: row.brand,
    type: row.type,
    title: row.title_en,
    titleJa: row.title_ja,
    coverImage: row.cover_image ?? undefined,
    status: row.status,
    publishedAt: row.published_at ?? undefined,
  }));
  const total = results && results.length > 0 ? Number((results[0] as any).total ?? 0) : 0;

  return c.json({ items, total, page, pageSize });
});

// ── Admin: list all ──────────────────────────────────────────────────────────

machineGuide.get('/admin/all', requireAuth, async (c) => {
  const page = Math.max(parseInt(c.req.query('page') ?? '1', 10) || 1, 1);
  const pageSize = Math.min(
    Math.max(parseInt(c.req.query('pageSize') ?? '20', 10) || 20, 1),
    100
  );
  const status = c.req.query('status');
  const q = c.req.query('q')?.trim();

  const filters: string[] = [];
  const binds: (string | number)[] = [];
  if (status === 'draft' || status === 'published') {
    filters.push('g.status = ?');
    binds.push(status);
  }
  if (q) {
    filters.push('(g.slug LIKE ? OR g.title_en LIKE ? OR g.title_ja LIKE ? OR g.brand LIKE ? OR g.model_series LIKE ? OR g.model_number LIKE ?)');
    const like = `%${q}%`;
    binds.push(like, like, like, like, like, like);
  }

  const where = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
  const offset = (page - 1) * pageSize;

  const { results } = await c.env.DB.prepare(
    `SELECT g.id, g.slug, g.brand, g.type, g.title_en, g.title_ja, g.status, g.updated_at,
            (SELECT url FROM machine_guide_images WHERE guide_id = g.id ORDER BY sort_order ASC LIMIT 1) AS cover_image,
            COUNT(*) OVER () AS total
     FROM machine_guides g
     ${where}
     ORDER BY g.updated_at DESC
     LIMIT ? OFFSET ?`
  ).bind(...binds, pageSize, offset).all<any>();

  const rows = results ?? [];
  const total = rows.length > 0 ? Number(rows[0].total ?? 0) : 0;
  return c.json({
    data: rows.map(({ total: _total, ...row }: any) => row),
    total,
    page,
    pageSize,
  });
});

// ── Admin: get one ───────────────────────────────────────────────────────────

machineGuide.get('/admin/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(
    `SELECT * FROM machine_guides WHERE id = ?`
  ).bind(id).first<any>();
  if (!row) throw new HTTPException(404, { message: 'Not found' });

  const [images, specs, faqs, related] = await Promise.all([
    c.env.DB.prepare(
      'SELECT id, url, alt_text, sort_order FROM machine_guide_images WHERE guide_id = ? ORDER BY sort_order ASC'
    ).bind(id).all<any>(),
    c.env.DB.prepare(
      'SELECT id, label_en, label_ja, value_en, value_ja, unit, sort_order FROM machine_guide_specs WHERE guide_id = ? ORDER BY sort_order ASC'
    ).bind(id).all<any>(),
    c.env.DB.prepare(
      'SELECT id, question_en, question_ja, answer_en, answer_ja, sort_order FROM machine_guide_faqs WHERE guide_id = ? ORDER BY sort_order ASC'
    ).bind(id).all<any>(),
    c.env.DB.prepare(
      `SELECT r.related_id, g.slug, g.brand, g.type, g.title_en
       FROM machine_guide_related r
       JOIN machine_guides g ON g.id = r.related_id
       WHERE r.parent_id = ?
       ORDER BY r.sort_order ASC`
    ).bind(id).all<any>(),
  ]);

  return c.json({
    data: {
      ...row,
      tags: parseJsonValue<string[]>(row.tags, []),
      page_options: parseJsonValue<Record<string, unknown>>(row.page_options, {}),
      images: images.results ?? [],
      specs: specs.results ?? [],
      faqs: faqs.results ?? [],
      related_ids: (related.results ?? []).map((r: any) => r.related_id),
      related_details: related.results ?? [],
    },
  });
});

// ── Create ───────────────────────────────────────────────────────────────────

machineGuide.post('/', requireAuth, zValidator('json', machineGuideCreateSchema), async (c) => {
  const body = c.req.valid('json');
  const id = newId();
  const now = new Date().toISOString();
  const relatedIds = normalizeRelatedIds(body.relatedIds, id);

  const existing = await c.env.DB.prepare(
    'SELECT id FROM machine_guides WHERE slug = ?'
  ).bind(body.slug).first<any>();
  if (existing) throw new HTTPException(409, { message: 'Slug already in use.' });

  const fields: Array<[string, unknown]> = [
    ['id', id],
    ['slug', body.slug],
    ['brand', body.brand],
    ['type', body.type],
    ['model_series', body.modelSeries ?? null],
    ['model_number', body.modelNumber ?? null],
    ['weight_class', body.weightClass ?? null],
    ['production_years', body.productionYears ?? null],
    ['export_from', body.exportFrom ?? null],
    ['title_en', body.titleEn],
    ['title_ja', body.titleJa ?? null],
    ['description_en', body.descriptionEn ?? null],
    ['description_ja', body.descriptionJa ?? null],
    ['meta_title_en', body.metaTitleEn ?? null],
    ['meta_title_ja', body.metaTitleJa ?? null],
    ['meta_description_en', body.metaDescriptionEn ?? null],
    ['meta_description_ja', body.metaDescriptionJa ?? null],
    ['status', body.status],
    ['published_at', body.status === 'published' ? now : null],
    ['created_at', now],
    ['updated_at', now],
    ['tags', JSON.stringify(body.tags ?? [])],
    ['page_options', JSON.stringify(body.pageOptions ?? {})],
  ];

  // Best-effort atomic insert. D1's batch() is sequential, not a transaction,
  // so on partial failure we explicitly delete the parent row to cascade
  // any child rows that did get written.
  try {
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO machine_guides (${fields.map((f) => f[0]).join(', ')})
         VALUES (${fields.map(() => '?').join(', ')})`
      ).bind(...fields.map((f) => f[1])),
      ...(body.images ?? []).map((img, idx) =>
        c.env.DB.prepare(
          'INSERT INTO machine_guide_images (id, guide_id, url, alt_text, sort_order) VALUES (?, ?, ?, ?, ?)'
        ).bind(newId(), id, img.url, img.altText ?? null, idx)
      ),
      ...(body.specs ?? []).map((s, idx) =>
        c.env.DB.prepare(
          'INSERT INTO machine_guide_specs (id, guide_id, label_en, label_ja, value_en, value_ja, unit, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(newId(), id, s.labelEn, s.labelJa ?? null, s.valueEn, s.valueJa ?? null, s.unit ?? null, idx)
      ),
      ...(body.faqs ?? []).map((f, idx) =>
        c.env.DB.prepare(
          'INSERT INTO machine_guide_faqs (id, guide_id, question_en, question_ja, answer_en, answer_ja, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
        ).bind(newId(), id, f.questionEn, f.questionJa ?? null, f.answerEn, f.answerJa ?? null, idx)
      ),
      ...relatedIds.map((rid, idx) =>
        c.env.DB.prepare(
          'INSERT OR IGNORE INTO machine_guide_related (parent_id, related_id, sort_order) VALUES (?, ?, ?)'
        ).bind(id, rid, idx)
      ),
    ]);
  } catch (err) {
    // Compensating delete: the parent cascade removes any child rows that
    // were inserted before the failure.
    await c.env.DB.prepare('DELETE FROM machine_guides WHERE id = ?').bind(id).run();
    throw new HTTPException(500, { message: 'Failed to create machine guide.' });
  }

  return c.json({ id, slug: body.slug }, 201);
});

// ── Update (full replace of children) ────────────────────────────────────────

machineGuide.put('/:id', requireAuth, zValidator('json', machineGuideUpdateSchema), async (c) => {
  const id = c.req.param('id');
  const body = c.req.valid('json');

  const existing = await c.env.DB.prepare('SELECT id FROM machine_guides WHERE id = ?').bind(id).first<any>();
  if (!existing) throw new HTTPException(404, { message: 'Not found' });

  if (body.slug) {
    const collision = await c.env.DB.prepare(
      'SELECT id FROM machine_guides WHERE slug = ? AND id != ?'
    ).bind(body.slug, id).first<any>();
    if (collision) throw new HTTPException(409, { message: 'Slug already in use.' });
  }

  const stmts: D1PreparedStatement[] = [];
  const now = new Date().toISOString();

  if (body.slug) {
    stmts.push(c.env.DB.prepare('UPDATE machine_guides SET slug = ?, updated_at = ? WHERE id = ?').bind(body.slug, now, id));
  }

  const columnUpdates: Array<[string, unknown]> = [];
  for (const [apiKey, col] of [
    ['brand', 'brand'],
    ['type', 'type'],
    ['modelSeries', 'model_series'],
    ['modelNumber', 'model_number'],
    ['weightClass', 'weight_class'],
    ['productionYears', 'production_years'],
    ['exportFrom', 'export_from'],
    ['titleEn', 'title_en'],
    ['titleJa', 'title_ja'],
    ['descriptionEn', 'description_en'],
    ['descriptionJa', 'description_ja'],
    ['metaTitleEn', 'meta_title_en'],
    ['metaTitleJa', 'meta_title_ja'],
    ['metaDescriptionEn', 'meta_description_en'],
    ['metaDescriptionJa', 'meta_description_ja'],
  ] as const) {
    if (!ALLOWED_COLUMNS.has(col)) continue;
    const v = (body as Record<string, unknown>)[apiKey];
    if (v !== undefined) columnUpdates.push([col, v]);
  }

  if (body.status !== undefined) {
    columnUpdates.push(['status', body.status]);
    if (body.status === 'published') {
      columnUpdates.push(['published_at', now]);
    }
  }
  if (body.tags !== undefined) {
    columnUpdates.push(['tags', JSON.stringify(body.tags)]);
  }
  if (body.pageOptions !== undefined) {
    columnUpdates.push(['page_options', JSON.stringify(body.pageOptions)]);
  }

  if (columnUpdates.length > 0) {
    const setClause = columnUpdates.map(([k]) => `${k} = ?`).join(', ');
    stmts.push(
      c.env.DB.prepare(
        `UPDATE machine_guides SET ${setClause}, updated_at = ? WHERE id = ?`
      ).bind(...columnUpdates.map(([, v]) => v), now, id)
    );
  }

  if (body.images) {
    stmts.push(c.env.DB.prepare('DELETE FROM machine_guide_images WHERE guide_id = ?').bind(id));
    body.images.forEach((img, idx) => {
      stmts.push(
        c.env.DB.prepare(
          'INSERT INTO machine_guide_images (id, guide_id, url, alt_text, sort_order) VALUES (?, ?, ?, ?, ?)'
        ).bind(newId(), id, img.url, img.altText ?? null, idx)
      );
    });
  }
  if (body.specs) {
    stmts.push(c.env.DB.prepare('DELETE FROM machine_guide_specs WHERE guide_id = ?').bind(id));
    body.specs.forEach((s, idx) => {
      stmts.push(
        c.env.DB.prepare(
          'INSERT INTO machine_guide_specs (id, guide_id, label_en, label_ja, value_en, value_ja, unit, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(newId(), id, s.labelEn, s.labelJa ?? null, s.valueEn, s.valueJa ?? null, s.unit ?? null, idx)
      );
    });
  }
  if (body.faqs) {
    stmts.push(c.env.DB.prepare('DELETE FROM machine_guide_faqs WHERE guide_id = ?').bind(id));
    body.faqs.forEach((f, idx) => {
      stmts.push(
        c.env.DB.prepare(
          'INSERT INTO machine_guide_faqs (id, guide_id, question_en, question_ja, answer_en, answer_ja, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
        ).bind(newId(), id, f.questionEn, f.questionJa ?? null, f.answerEn, f.answerJa ?? null, idx)
      );
    });
  }
  if (body.relatedIds) {
    const relatedIds = normalizeRelatedIds(body.relatedIds, id);
    stmts.push(c.env.DB.prepare('DELETE FROM machine_guide_related WHERE parent_id = ?').bind(id));
    relatedIds.forEach((rid, idx) => {
      stmts.push(
        c.env.DB.prepare(
          'INSERT OR IGNORE INTO machine_guide_related (parent_id, related_id, sort_order) VALUES (?, ?, ?)'
        ).bind(id, rid, idx)
      );
    });
  }

  if (stmts.length > 0) {
    try {
      await c.env.DB.batch(stmts);
    } catch (err) {
      // The DB's UNIQUE(slug) constraint catches the race that the pre-check
      // above can miss when two requests update the same guide to the same
      // new slug simultaneously. Remap that to a clean 409.
      const message = err instanceof Error ? err.message : String(err);
      if (/UNIQUE constraint failed: machine_guides\.slug/i.test(message)) {
        throw new HTTPException(409, { message: 'Slug already in use.' });
      }
      throw new HTTPException(500, { message: 'Failed to update machine guide.' });
    }
  }

  return c.json({ id, ok: true });
});

// ── Delete (cascades via FK) ─────────────────────────────────────────────────

machineGuide.delete('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare('DELETE FROM machine_guides WHERE id = ?').bind(id).run();
  return c.json({ ok: true });
});

export default machineGuide;
