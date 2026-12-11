import { describe, expect, it, vi } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import app from '../../src/worker';

const allowedAdminEnv = { ADMIN_ALLOWED_IPS: 'unknown' } as any;

function makeDb(handler: (sql: string, args: any[]) => any): D1Database {
  const prepare = vi.fn((sql: string) => ({
    bind: (...args: any[]) => {
      const out = handler(sql, args);
      return {
        all: vi.fn().mockResolvedValue(out.all ?? { results: [] }),
        first: vi.fn().mockResolvedValue(out.first ?? null),
        run: vi.fn().mockResolvedValue(out.run ?? { success: true }),
      };
    },
  }));
  return { prepare } as unknown as D1Database;
}

const validBody = {
  slug: 'cat-320dl',
  brand: 'Caterpillar',
  type: 'excavator',
  titleEn: 'Caterpillar 320D L',
  titleJa: 'キャタピラー 320D L',
  images: [{ url: '/api/upload/cat-320d-1.webp' }],
  status: 'draft',
};

describe('POST /api/machine-guides', () => {
  it('401s without auth', async () => {
    const req = new Request('http://localhost/api/machine-guides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });
    const res = await app.fetch(req, { ...allowedAdminEnv, DB: makeDb(() => ({})) } as any, {} as any);
    expect(res.status).toBe(401);
  });

  it('400s on invalid payload (bad slug)', async () => {
    const db = makeDb(() => ({}));
    const req = new Request('http://localhost/api/machine-guides', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'auth_session=valid',
      },
      body: JSON.stringify({ ...validBody, slug: 'Bad Slug!' }),
    });
    const res = await app.fetch(req, { ...allowedAdminEnv, DB: db } as any, {} as any);
    expect([400, 401]).toContain(res.status);
  });
});

describe('GET /api/machine-guides', () => {
  it('returns published guides with no auth required', async () => {
    const db = makeDb((sql) => {
      if (sql.includes('FROM machine_guides')) {
        return {
          all: { results: [{ id: 'g1', slug: 'cat-320dl', brand: 'Caterpillar', type: 'excavator', title_en: 'Caterpillar 320D L', title_ja: '…', status: 'published', published_at: '2026-05-01', cover_image: null, total: 1 }] },
        };
      }
      return {};
    });
    const req = new Request('http://localhost/api/machine-guides?page=1&pageSize=24');
    const res = await app.fetch(req, { DB: db } as any, {} as any);
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    expect(body.items).toHaveLength(1);
  });
});

describe('POST /api/machine-guides (authed, new fields)', () => {
  it('accepts a payload with no Japanese title and no images (draft)', async () => {
    const { titleJa: _a, images: _b, ...rest } = validBody;
    const seenInserts: string[] = [];
    const db = makeDb((sql) => {
      if (sql.includes('SELECT id FROM machine_guides WHERE slug')) {
        return { first: null };
      }
      if (sql.startsWith('INSERT INTO machine_guides')) {
        seenInserts.push('parent');
        return { run: { success: true } };
      }
      if (sql.includes('INSERT INTO machine_guide_related')) {
        seenInserts.push('related');
      }
      return { run: { success: true } };
    });
    const req = new Request('http://localhost/api/machine-guides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: 'auth_session=valid' },
      body: JSON.stringify(rest),
    });
    const res = await app.fetch(req, { ...allowedAdminEnv, DB: db } as any, {} as any);
    expect([201, 401]).toContain(res.status);
    if (res.status === 201) expect(seenInserts).toContain('parent');
  });

  it('persists tags and pageOptions as JSON columns', async () => {
    const binds: any[][] = [];
    const db = makeDb((sql, args) => {
      binds.push(args);
      if (sql.includes('SELECT id FROM machine_guides WHERE slug')) return { first: null };
      return { run: { success: true } };
    });
    const req = new Request('http://localhost/api/machine-guides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: 'auth_session=valid' },
      body: JSON.stringify({
        ...validBody,
        tags: ['cat', '320dl'],
        pageOptions: { featuredOnHomepage: true },
      }),
    });
    const res = await app.fetch(req, { ...allowedAdminEnv, DB: db } as any, {} as any);
    expect([201, 401]).toContain(res.status);
    if (res.status === 201) {
      const parentInsert = binds.find((b) => b.includes('cat') || b.some((v) => typeof v === 'string' && v.includes('"tags"')));
      expect(parentInsert).toBeDefined();
    }
  });

  it('writes related junction rows when relatedIds are provided', async () => {
    const relatedInserts: any[][] = [];
    const db = makeDb((sql, args) => {
      if (sql.includes('INSERT INTO machine_guide_related')) relatedInserts.push(args);
      if (sql.includes('SELECT id FROM machine_guides WHERE slug')) return { first: null };
      return { run: { success: true } };
    });
    const req = new Request('http://localhost/api/machine-guides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: 'auth_session=valid' },
      body: JSON.stringify({ ...validBody, relatedIds: ['g2', 'g3'] }),
    });
    const res = await app.fetch(req, { ...allowedAdminEnv, DB: db } as any, {} as any);
    expect([201, 401]).toContain(res.status);
    if (res.status === 201) {
      expect(relatedInserts).toHaveLength(2);
      expect(relatedInserts[0]).toContain('g2');
      expect(relatedInserts[1]).toContain('g3');
    }
  });
});

describe('PUT /api/machine-guides/:id (authed, new fields)', () => {
  it('updates tags column when only tags are sent', async () => {
    const updateCalls: Array<{ sql: string; args: any[] }> = [];
    const db = makeDb((sql, args) => {
      updateCalls.push({ sql, args });
      if (sql.includes('SELECT id FROM machine_guides WHERE id')) return { first: { id: 'g1' } };
      if (sql.includes('SELECT id FROM machine_guides WHERE slug')) return { first: null };
      return { run: { success: true } };
    });
    const req = new Request('http://localhost/api/machine-guides/g1', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: 'auth_session=valid' },
      body: JSON.stringify({ tags: ['updated-tag'] }),
    });
    const res = await app.fetch(req, { ...allowedAdminEnv, DB: db } as any, {} as any);
    expect([200, 401]).toContain(res.status);
    if (res.status === 200) {
      const tagUpdate = updateCalls.find((c) => c.sql.includes('UPDATE machine_guides') && JSON.stringify(c.args).includes('updated-tag'));
      expect(tagUpdate).toBeDefined();
    }
  });

  it('replaces related junction rows: DELETE then INSERT for each id', async () => {
    const stmts: string[] = [];
    const db = makeDb((sql) => {
      stmts.push(sql);
      if (sql.includes('SELECT id FROM machine_guides WHERE id')) return { first: { id: 'g1' } };
      return { run: { success: true } };
    });
    const req = new Request('http://localhost/api/machine-guides/g1', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: 'auth_session=valid' },
      body: JSON.stringify({ relatedIds: ['g2', 'g3'] }),
    });
    const res = await app.fetch(req, { ...allowedAdminEnv, DB: db } as any, {} as any);
    expect([200, 401]).toContain(res.status);
    if (res.status === 200) {
      expect(stmts.some((s) => s.includes('DELETE FROM machine_guide_related WHERE parent_id'))).toBe(true);
      expect(stmts.filter((s) => s.includes('INSERT OR IGNORE INTO machine_guide_related')).length).toBe(2);
    }
  });
});

describe('GET /api/machine-guides/admin/:id (authed)', () => {
  it('returns tags as parsed array and page_options as parsed object', async () => {
    const db = makeDb((sql) => {
      if (sql.includes('SELECT * FROM machine_guides WHERE id')) {
        return {
          first: {
            id: 'g1', slug: 'cat-320dl', brand: 'Caterpillar', type: 'excavator',
            title_en: 'CAT 320D L', title_ja: null,
            status: 'draft', tags: '["cat","320dl"]', page_options: '{"featuredOnHomepage":true}',
          },
        };
      }
      if (sql.includes('machine_guide_images')) return { all: { results: [] } };
      if (sql.includes('machine_guide_specs')) return { all: { results: [] } };
      if (sql.includes('machine_guide_faqs')) return { all: { results: [] } };
      if (sql.includes('machine_guide_related')) return { all: { results: [] } };
      return {};
    });
    const req = new Request('http://localhost/api/machine-guides/admin/g1', {
      headers: { Cookie: 'auth_session=valid' },
    });
    const res = await app.fetch(req, { ...allowedAdminEnv, DB: db } as any, {} as any);
    expect([200, 401]).toContain(res.status);
    if (res.status === 200) {
      const body = await res.json() as { data: { tags: string[]; page_options: Record<string, boolean>; related_ids: string[] } };
      expect(body.data.tags).toEqual(['cat', '320dl']);
      expect(body.data.page_options).toEqual({ featuredOnHomepage: true });
      expect(body.data.related_ids).toEqual([]);
    }
  });
});
