import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';

const all = vi.fn();
const first = vi.fn();
const bind = vi.fn(() => ({ all, first }));
const prepare = vi.fn(() => ({ bind }));
const db = { prepare } as unknown as D1Database;

import { listPublishedGuides, getGuideBySlug } from '../../src/lib/machineGuide';

describe('Public page data layer', () => {
  it('listPublishedGuides respects pageSize and offset', async () => {
    all.mockResolvedValue({ results: [] });
    await listPublishedGuides(db, { page: 2, pageSize: 12 }, 'en');
    expect(bind).toHaveBeenCalledWith(/* pageSize */ 12, /* offset */ 12);
  });

  it('getGuideBySlug returns null for unknown slug → page would 404', async () => {
    first.mockResolvedValue(null);
    const result = await getGuideBySlug(db, 'nope', 'en');
    expect(result).toBeNull();
  });

  it('keeps legacy /ja/machine-guide routes as explicit 301 fallbacks instead of framework 404s', () => {
    const indexSource = readFileSync(new URL('../../src/pages/ja/machine-guide/index.astro', import.meta.url), 'utf8');
    const detailSource = readFileSync(new URL('../../src/pages/ja/machine-guide/[slug].astro', import.meta.url), 'utf8');

    expect(indexSource).toContain('Astro.redirect(');
    expect(indexSource).toContain('/machine-guide/');
    expect(detailSource).toContain('Astro.redirect(');
    expect(detailSource).toContain('/machine-guide/');
    expect(indexSource).toContain(', 301)');
    expect(detailSource).toContain(', 301)');
  });
});
