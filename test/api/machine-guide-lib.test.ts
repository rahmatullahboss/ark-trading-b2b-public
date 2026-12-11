import { describe, expect, it, vi } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import {
  MACHINE_GUIDE_TYPES,
  getDistinctBrands,
  getDistinctTypes,
  listPublishedGuides,
  getGuideBySlug,
  getAdminGuideById,
  getAllPublishedGuideSlugs,
} from '../../src/lib/machineGuide';

function makeDb(handlers: Record<string, any>): D1Database {
  const prepare = vi.fn((sql: string) => {
    for (const [pattern, handler] of Object.entries(handlers)) {
      if (sql.includes(pattern)) {
        // Build a single statement whose bind() returns the same chained
        // mock so that `.bind().all()` and `.bind()` directly return the same
        // data.  Tests can either call .bind(x).all() or .all() and see the
        // same fixture rows.
        const all = vi.fn().mockImplementation(() => Promise.resolve(handler.all?.([]) ?? { results: [] }));
        const first = vi.fn().mockResolvedValue(handler.first?.([]) ?? null);
        const run = vi.fn().mockResolvedValue({ success: true });
        const stmt: any = {
          bind: (...args: any[]) => {
            // Update the fixture with the bound args so handler.all(args)
            // can branch on parameter values.
            return {
              all: vi.fn().mockImplementation(() => Promise.resolve(handler.all?.(args) ?? { results: [] })),
              first: vi.fn().mockResolvedValue(handler.first?.(args) ?? null),
              run: vi.fn().mockResolvedValue({ success: true }),
            };
          },
        };
        stmt.all = all;
        stmt.first = first;
        stmt.run = run;
        return stmt;
      }
    }
    throw new Error(`No test handler for SQL: ${sql.slice(0, 80)}…`);
  });
  return { prepare } as unknown as D1Database;
}

describe('MACHINE_GUIDE_TYPES', () => {
  it('exposes the canonical allow-list', () => {
    expect(MACHINE_GUIDE_TYPES).toEqual([
      'excavator',
      'mini_excavator',
      'bulldozer',
      'wheel_loader',
      'crane',
      'dump_truck',
      'forklift',
      'generator',
    ]);
  });
});

describe('getDistinctBrands', () => {
  it('returns the brand rows from D1', async () => {
    const db = makeDb({
      'DISTINCT brand': {
        all: () => ({ results: [{ brand: 'Caterpillar' }, { brand: 'Komatsu' }] }),
      },
    });
    const brands = await getDistinctBrands(db);
    expect(brands).toEqual(['Caterpillar', 'Komatsu']);
  });
});

describe('getDistinctTypes', () => {
  it('returns the type rows from D1', async () => {
    const db = makeDb({
      'DISTINCT type': {
        all: () => ({ results: [{ type: 'excavator' }, { type: 'bulldozer' }] }),
      },
    });
    const types = await getDistinctTypes(db);
    expect(types).toEqual(['excavator', 'bulldozer']);
  });
});

describe('listPublishedGuides', () => {
  it('returns paginated summaries with cover image', async () => {
    const db = makeDb({
      'FROM machine_guides': {
        all: () => ({
          results: [
            {
              id: 'g1',
              slug: 'cat-320dl',
              brand: 'Caterpillar',
              type: 'excavator',
              title_en: 'Caterpillar 320D L',
              title_ja: 'キャタピラー 320D L',
              status: 'published',
              published_at: '2026-05-01',
              cover_image: '/api/upload/cat-320d-1.webp',
              total: 42,
            },
          ],
        }),
      },
    });
    const result = await listPublishedGuides(db, { page: 1, pageSize: 24 }, 'en');
    expect(result.items).toHaveLength(1);
    expect(result.items[0].title).toBe('Caterpillar 320D L');
    expect(result.items[0].coverImage).toBe('/api/upload/cat-320d-1.webp');
    expect(result.total).toBe(42);
  });

  it('uses JA title and description when locale is ja', async () => {
    const db = makeDb({
      'FROM machine_guides': {
        all: () => ({
          results: [
            {
              id: 'g1',
              slug: 'cat-320dl',
              brand: 'Caterpillar',
              type: 'excavator',
              title_en: 'Caterpillar 320D L',
              title_ja: 'キャタピラー 320D L',
              status: 'published',
              published_at: '2026-05-01',
              cover_image: null,
              total: 1,
            },
          ],
        }),
      },
    });
    const result = await listPublishedGuides(db, { page: 1, pageSize: 24 }, 'ja');
    expect(result.items[0].title).toBe('キャタピラー 320D L');
  });
});

describe('getGuideBySlug', () => {
  it('returns null when the slug does not exist', async () => {
    const db = makeDb({
      'FROM machine_guides': { first: () => null },
    });
    const result = await getGuideBySlug(db, 'nope', 'en');
    expect(result).toBeNull();
  });

  it('returns the full detail with images, specs, and FAQs', async () => {
    const db = makeDb({
      'FROM machine_guides': {
        first: () => ({
          id: 'g1',
          slug: 'cat-320dl',
          brand: 'Caterpillar',
          type: 'excavator',
          model_series: '300 Series',
          model_number: '320D L',
          weight_class: '20-ton',
          production_years: '2007 – 2014',
          export_from: 'Nagoya, Japan',
          title_en: 'Caterpillar 320D L',
          title_ja: 'キャタピラー 320D L',
          description_en: 'A reliable excavator.',
          description_ja: '信頼性の高い油圧ショベル。',
          meta_title_en: null,
          meta_title_ja: null,
          meta_description_en: null,
          meta_description_ja: null,
          status: 'published',
          published_at: '2026-05-01',
          cover_image: '/api/upload/cover.webp',
        }),
      },
      'FROM machine_guide_images': {
        all: () => ({ results: [{ url: '/api/upload/cover.webp', alt_text: 'cover' }] }),
      },
      'FROM machine_guide_specs': {
        all: () => ({
          results: [
            {
              label_en: 'Operating Weight',
              label_ja: '運転重量',
              value_en: '20,000',
              value_ja: '20,000',
              unit: 'kg',
            },
          ],
        }),
      },
      'FROM machine_guide_faqs': {
        all: () => ({
          results: [
            {
              question_en: 'Cost?',
              question_ja: '価格?',
              answer_en: 'Contact us.',
              answer_ja: 'お問い合わせください。',
            },
          ],
        }),
      },
      'FROM machine_guide_related': {
        all: () => ({ results: [] }),
      },
    });

    const guide = await getGuideBySlug(db, 'cat-320dl', 'en');
    expect(guide).not.toBeNull();
    expect(guide!.title).toBe('Caterpillar 320D L');
    expect(guide!.specs[0].label).toBe('Operating Weight');
    expect(guide!.faqs[0].question).toBe('Cost?');
  });
});

describe('getAdminGuideById', () => {
  it('returns the full detail with both EN and JA fields exposed', async () => {
    const db = makeDb({
      'FROM machine_guides': {
        first: () => ({
          id: 'g1',
          slug: 'cat-320dl',
          brand: 'Caterpillar',
          type: 'excavator',
          model_series: '300 Series',
          model_number: '320D L',
          weight_class: '20-ton',
          production_years: '2007 – 2014',
          export_from: 'Nagoya, Japan',
          title_en: 'Caterpillar 320D L',
          title_ja: 'キャタピラー 320D L',
          description_en: 'A reliable excavator.',
          description_ja: '信頼性の高い油圧ショベル。',
          meta_title_en: 'Buy a used CAT 320D L',
          meta_title_ja: '中古 CAT 320D L を買う',
          meta_description_en: 'Used CAT 320D L for sale.',
          meta_description_ja: '中古 CAT 320D L 販売中。',
          status: 'published',
          published_at: '2026-05-01',
          cover_image: '/api/upload/cover.webp',
        }),
      },
      'FROM machine_guide_images': {
        all: () => ({ results: [{ id: 'i1', url: '/api/upload/cover.webp', alt_text: 'cover', sort_order: 0 }] }),
      },
      'FROM machine_guide_specs': {
        all: () => ({
          results: [
            {
              id: 's1',
              label_en: 'Operating Weight',
              label_ja: '運転重量',
              value_en: '20,000',
              value_ja: '20,000',
              unit: 'kg',
              sort_order: 0,
            },
          ],
        }),
      },
      'FROM machine_guide_faqs': {
        all: () => ({
          results: [
            {
              id: 'f1',
              question_en: 'Cost?',
              question_ja: '価格?',
              answer_en: 'Contact us.',
              answer_ja: 'お問い合わせください。',
              sort_order: 0,
            },
          ],
        }),
      },
      'FROM machine_guide_related': {
        all: () => ({ results: [] }),
      },
    });

    const guide = await getAdminGuideById(db, 'g1');
    expect(guide).not.toBeNull();
    // Primary fields use EN by convention; *_Ja siblings carry the JA values.
    expect(guide!.title).toBe('Caterpillar 320D L');
    expect(guide!.titleJa).toBe('キャタピラー 320D L');
    expect(guide!.description).toBe('A reliable excavator.');
    expect(guide!.descriptionJa).toBe('信頼性の高い油圧ショベル。');
    expect(guide!.metaTitle).toBe('Buy a used CAT 320D L');
    expect(guide!.metaTitleJa).toBe('中古 CAT 320D L を買う');
    expect(guide!.metaDescription).toBe('Used CAT 320D L for sale.');
    expect(guide!.metaDescriptionJa).toBe('中古 CAT 320D L 販売中。');
    // Specs and FAQs map both locales side-by-side, regardless of `locale`.
    expect(guide!.specs[0]).toMatchObject({
      label: 'Operating Weight',
      labelJa: '運転重量',
      value: '20,000',
      valueJa: '20,000',
      unit: 'kg',
    });
    expect(guide!.faqs[0]).toMatchObject({
      question: 'Cost?',
      questionJa: '価格?',
      answer: 'Contact us.',
      answerJa: 'お問い合わせください。',
    });
  });

  it('returns null when the id does not exist', async () => {
    const db = makeDb({
      'FROM machine_guides': { first: () => null },
    });
    const result = await getAdminGuideById(db, 'missing');
    expect(result).toBeNull();
  });
});

describe('getAllPublishedGuideSlugs', () => {
  it('maps D1 rows to { slug, updatedAt } with updated_at → updatedAt', async () => {
    const db = makeDb({
      'SELECT slug, updated_at': {
        all: () => ({
          results: [
            { slug: 'cat-320dl', updated_at: '2026-05-01T12:00:00Z' },
            { slug: 'komatsu-pc200', updated_at: '2026-04-15T08:30:00Z' },
          ],
        }),
      },
    });
    const result = await getAllPublishedGuideSlugs(db);
    expect(result).toEqual([
      { slug: 'cat-320dl', updatedAt: '2026-05-01T12:00:00Z' },
      { slug: 'komatsu-pc200', updatedAt: '2026-04-15T08:30:00Z' },
    ]);
  });
});

describe('tag and pageOption parsing', () => {
  it('parses tags JSON column into a string array', async () => {
    const db = makeDb({
      'FROM machine_guides': {
        first: () => ({
          id: 'g1', slug: 'cat-320dl', brand: 'Caterpillar', type: 'excavator',
          title_en: 'Caterpillar 320D L', title_ja: '…', status: 'published',
          tags: '["cat","320dl","japan"]',
        }),
      },
      'FROM machine_guide_images': { all: () => ({ results: [] }) },
      'FROM machine_guide_specs': { all: () => ({ results: [] }) },
      'FROM machine_guide_faqs': { all: () => ({ results: [] }) },
      'FROM machine_guide_related': { all: () => ({ results: [] }) },
    });
    const guide = await getGuideBySlug(db, 'cat-320dl', 'en');
    expect(guide!.tags).toEqual(['cat', '320dl', 'japan']);
  });

  it('returns empty array when tags column is null', async () => {
    const db = makeDb({
      'FROM machine_guides': {
        first: () => ({
          id: 'g1', slug: 'cat-320dl', brand: 'Caterpillar', type: 'excavator',
          title_en: 'Caterpillar 320D L', title_ja: '…', status: 'published',
          tags: null,
        }),
      },
      'FROM machine_guide_images': { all: () => ({ results: [] }) },
      'FROM machine_guide_specs': { all: () => ({ results: [] }) },
      'FROM machine_guide_faqs': { all: () => ({ results: [] }) },
      'FROM machine_guide_related': { all: () => ({ results: [] }) },
    });
    const guide = await getGuideBySlug(db, 'cat-320dl', 'en');
    expect(guide!.tags).toEqual([]);
  });

  it('parses page_options JSON column with default fallbacks', async () => {
    const db = makeDb({
      'FROM machine_guides': {
        first: () => ({
          id: 'g1', slug: 'cat-320dl', brand: 'Caterpillar', type: 'excavator',
          title_en: 'Caterpillar 320D L', title_ja: '…', status: 'published',
          page_options: '{"featuredOnHomepage":true}',
        }),
      },
      'FROM machine_guide_images': { all: () => ({ results: [] }) },
      'FROM machine_guide_specs': { all: () => ({ results: [] }) },
      'FROM machine_guide_faqs': { all: () => ({ results: [] }) },
      'FROM machine_guide_related': { all: () => ({ results: [] }) },
    });
    const guide = await getGuideBySlug(db, 'cat-320dl', 'en');
    expect(guide!.pageOptions).toEqual({
      showInquiryButton: true,
      showSpecsTable: true,
      showFaqSection: true,
      showRelatedMachines: true,
      featuredOnHomepage: true,
    });
  });

  it('returns default pageOptions when column is invalid JSON', async () => {
    const db = makeDb({
      'FROM machine_guides': {
        first: () => ({
          id: 'g1', slug: 'cat-320dl', brand: 'Caterpillar', type: 'excavator',
          title_en: 'Caterpillar 320D L', title_ja: '…', status: 'published',
          page_options: 'not-json',
        }),
      },
      'FROM machine_guide_images': { all: () => ({ results: [] }) },
      'FROM machine_guide_specs': { all: () => ({ results: [] }) },
      'FROM machine_guide_faqs': { all: () => ({ results: [] }) },
      'FROM machine_guide_related': { all: () => ({ results: [] }) },
    });
    const guide = await getGuideBySlug(db, 'cat-320dl', 'en');
    expect(guide!.pageOptions.featuredOnHomepage).toBe(false);
  });

  it('populates relatedIds from the related junction table', async () => {
    const db = makeDb({
      'FROM machine_guides': {
        first: () => ({
          id: 'g1', slug: 'cat-320dl', brand: 'Caterpillar', type: 'excavator',
          title_en: 'Caterpillar 320D L', title_ja: '…', status: 'published',
        }),
      },
      'FROM machine_guide_related': {
        all: () => ({ results: [{ id: 'g2' }, { id: 'g3' }] }),
      },
      'FROM machine_guide_images': { all: () => ({ results: [] }) },
      'FROM machine_guide_specs': { all: () => ({ results: [] }) },
      'FROM machine_guide_faqs': { all: () => ({ results: [] }) },
    });
    const guide = await getGuideBySlug(db, 'cat-320dl', 'en');
    expect(guide!.relatedIds).toEqual(['g2', 'g3']);
  });
});

describe('null-tolerant title_ja', () => {
  it('returns empty string for titleJa when title_ja column is null', async () => {
    const db = makeDb({
      'FROM machine_guides': {
        first: () => ({
          id: 'g1', slug: 'cat-320dl', brand: 'Caterpillar', type: 'excavator',
          title_en: 'Caterpillar 320D L', title_ja: null, status: 'published',
        }),
      },
      'FROM machine_guide_images': { all: () => ({ results: [] }) },
      'FROM machine_guide_specs': { all: () => ({ results: [] }) },
      'FROM machine_guide_faqs': { all: () => ({ results: [] }) },
      'FROM machine_guide_related': { all: () => ({ results: [] }) },
    });
    const guide = await getGuideBySlug(db, 'cat-320dl', 'ja');
    expect(guide!.title).toBe('Caterpillar 320D L');
    expect(guide!.titleJa).toBe('');
  });
});
