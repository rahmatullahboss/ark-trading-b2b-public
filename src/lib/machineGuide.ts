/**
 * D1 Database Query Helpers for the Machine Guide feature.
 *
 * Mirrors the shape of src/lib/gallery.ts but adds specs + FAQs collections.
 * Pure async functions; no HTTP/auth concerns (those live in routes/machineGuide.ts).
 */
import type { D1Database } from '@cloudflare/workers-types';

// Re-import from the schema module to avoid duplicating the allow-list.
import { MACHINE_GUIDE_TYPES } from '../schemas/machineGuide';
export { MACHINE_GUIDE_TYPES };
export type MachineGuideType = (typeof MACHINE_GUIDE_TYPES)[number];

// ── View types ────────────────────────────────────────────────────────────────

export interface MachineGuideSummary {
  id: string;
  slug: string;
  brand: string;
  type: string;
  title: string;
  titleJa: string;
  coverImage?: string;
  status: string;
  publishedAt?: string;
}

export interface MachineGuideImage {
  url: string;
  alt?: string;
}

export interface MachineGuideSpec {
  label: string;
  labelJa: string;
  value: string;
  valueJa: string;
  unit?: string;
}

export interface MachineGuideFaq {
  question: string;
  questionJa: string;
  answer: string;
  answerJa: string;
}

export interface PageOptions {
  showInquiryButton: boolean;
  showSpecsTable: boolean;
  showFaqSection: boolean;
  showRelatedMachines: boolean;
  featuredOnHomepage: boolean;
}

export const DEFAULT_PAGE_OPTIONS: PageOptions = {
  showInquiryButton: true,
  showSpecsTable: true,
  showFaqSection: true,
  showRelatedMachines: true,
  featuredOnHomepage: false,
};

export interface MachineGuideDetail extends MachineGuideSummary {
  modelSeries?: string;
  modelNumber?: string;
  weightClass?: string;
  productionYears?: string;
  exportFrom?: string;
  description?: string;
  descriptionJa?: string;
  metaTitle?: string;
  metaTitleJa?: string;
  metaDescription?: string;
  metaDescriptionJa?: string;
  images: MachineGuideImage[];
  specs: MachineGuideSpec[];
  faqs: MachineGuideFaq[];
  tags: string[];
  relatedIds: string[];
  relatedGuides: MachineGuideSummary[];
  pageOptions: PageOptions;
}

export interface ListResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

// ── Internal row shapes (D1 SELECT shape, snake_case) ─────────────────────────

interface GuideRow {
  id: string;
  slug: string;
  brand: string;
  type: string;
  model_series?: string | null;
  model_number?: string | null;
  weight_class?: string | null;
  production_years?: string | null;
  export_from?: string | null;
  title_en: string;
  title_ja?: string | null;
  description_en?: string | null;
  description_ja?: string | null;
  meta_title_en?: string | null;
  meta_title_ja?: string | null;
  meta_description_en?: string | null;
  meta_description_ja?: string | null;
  status: string;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
  cover_image?: string | null;
  tags?: string | null;
  page_options?: string | null;
  total?: number;
}

function parseTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return [];
  }
}

function parsePageOptions(raw: string | null | undefined): PageOptions {
  if (!raw) return { ...DEFAULT_PAGE_OPTIONS };
  try {
    const v = JSON.parse(raw);
    return { ...DEFAULT_PAGE_OPTIONS, ...(v && typeof v === 'object' ? v : {}) };
  } catch {
    return { ...DEFAULT_PAGE_OPTIONS };
  }
}

function mapSummary(row: GuideRow, locale: 'ja' | 'en'): MachineGuideSummary {
  return {
    id: row.id,
    slug: row.slug,
    brand: row.brand,
    type: row.type,
    title: locale === 'ja' ? (row.title_ja ?? row.title_en) : row.title_en,
    titleJa: row.title_ja ?? '',
    coverImage: row.cover_image ?? undefined,
    status: row.status,
    publishedAt: row.published_at ?? undefined,
  };
}

function mapDetail(row: GuideRow, locale: 'ja' | 'en'): MachineGuideDetail {
  return {
    ...mapSummary(row, locale),
    modelSeries: row.model_series ?? undefined,
    modelNumber: row.model_number ?? undefined,
    weightClass: row.weight_class ?? undefined,
    productionYears: row.production_years ?? undefined,
    exportFrom: row.export_from ?? undefined,
    description: (locale === 'ja' ? row.description_ja : row.description_en) ?? undefined,
    descriptionJa: row.description_ja ?? undefined,
    metaTitle: (locale === 'ja' ? row.meta_title_ja : row.meta_title_en) ?? undefined,
    metaTitleJa: row.meta_title_ja ?? undefined,
    metaDescription: (locale === 'ja' ? row.meta_description_ja : row.meta_description_en) ?? undefined,
    metaDescriptionJa: row.meta_description_ja ?? undefined,
    images: [],
    specs: [],
    faqs: [],
    tags: parseTags(row.tags),
    relatedIds: [],
    relatedGuides: [],
    pageOptions: parsePageOptions(row.page_options),
  };
}

// ── Public API ────────────────────────────────────────────────────────────────

export interface ListOpts {
  page: number;
  pageSize: number;
  brand?: string;
  type?: string;
}

export async function listPublishedGuides(
  db: D1Database,
  opts: ListOpts,
  locale: 'ja' | 'en'
): Promise<ListResult<MachineGuideSummary>> {
  const { page, pageSize, brand, type } = opts;
  const offset = (page - 1) * pageSize;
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

  const sql = `
    SELECT
      g.*,
      (SELECT url FROM machine_guide_images WHERE guide_id = g.id ORDER BY sort_order ASC LIMIT 1) AS cover_image,
      COUNT(*) OVER () AS total
    FROM machine_guides g
    ${where}
    ORDER BY published_at DESC
    LIMIT ? OFFSET ?
  `;

  const { results } = await db
    .prepare(sql)
    .bind(...binds, pageSize, offset)
    .all<GuideRow>();

  const items = (results ?? []).map((row) => mapSummary(row, locale));
  const total = results && results.length > 0 ? Number((results[0] as GuideRow).total ?? 0) : 0;

  return { items, total, page, pageSize };
}

export async function getGuideBySlug(
  db: D1Database,
  slug: string,
  locale: 'ja' | 'en'
): Promise<MachineGuideDetail | null> {
  const row = await db
    .prepare(
      `SELECT
         g.*,
         (SELECT url FROM machine_guide_images WHERE guide_id = g.id ORDER BY sort_order ASC LIMIT 1) AS cover_image
       FROM machine_guides g
       WHERE slug = ? AND status = 'published'`
    )
    .bind(slug)
    .first<GuideRow>();

  if (!row) return null;

  const [imagesRes, specsRes, faqsRes, relatedRes] = await Promise.all([
    db
      .prepare('SELECT url, alt_text FROM machine_guide_images WHERE guide_id = ? ORDER BY sort_order ASC')
      .bind(row.id)
      .all<{ url: string; alt_text: string | null }>(),
    db
      .prepare(
        'SELECT label_en, label_ja, value_en, value_ja, unit FROM machine_guide_specs WHERE guide_id = ? ORDER BY sort_order ASC'
      )
      .bind(row.id)
      .all<{
        label_en: string;
        label_ja: string;
        value_en: string;
        value_ja: string;
        unit: string | null;
      }>(),
    db
      .prepare(
        'SELECT question_en, question_ja, answer_en, answer_ja FROM machine_guide_faqs WHERE guide_id = ? ORDER BY sort_order ASC'
      )
      .bind(row.id)
      .all<{
        question_en: string;
        question_ja: string;
        answer_en: string;
        answer_ja: string;
      }>(),
    db
      .prepare(
        `SELECT g.id, g.slug, g.brand, g.type, g.title_en, g.title_ja, g.status, g.published_at,
                (SELECT url FROM machine_guide_images WHERE guide_id = g.id ORDER BY sort_order ASC LIMIT 1) AS cover_image
         FROM machine_guide_related r
         JOIN machine_guides g ON g.id = r.related_id
         WHERE r.parent_id = ? AND g.status = 'published'
         ORDER BY r.sort_order ASC`
      )
      .bind(row.id)
      .all<GuideRow>(),
  ]);

  const detail = mapDetail(row, locale);
  detail.images = (imagesRes.results ?? []).map((i) => ({ url: i.url, alt: i.alt_text ?? undefined }));
  detail.specs = (specsRes.results ?? []).map((s) => ({
    label: locale === 'ja' ? (s.label_ja || s.label_en) : s.label_en,
    labelJa: s.label_ja,
    value: locale === 'ja' ? (s.value_ja || s.value_en) : s.value_en,
    valueJa: s.value_ja,
    unit: s.unit ?? undefined,
  }));
  detail.faqs = (faqsRes.results ?? []).map((f) => ({
    question: locale === 'ja' ? (f.question_ja || f.question_en) : f.question_en,
    questionJa: f.question_ja,
    answer: locale === 'ja' ? (f.answer_ja || f.answer_en) : f.answer_en,
    answerJa: f.answer_ja,
  }));
  // The junction query selects the full guide row (so the admin previews can
  // surface the related guides' titles), but for the public detail view we
  // only need the ids.  Accept either `{ id }` rows or full GuideRow rows so
  // tests can pass either shape.
  const relatedRows = (relatedRes.results ?? []) as Array<{ id: string }>;
  detail.relatedGuides = relatedRows.map((r) => mapSummary(r as GuideRow, locale));
  detail.relatedIds = relatedRows.map((r) => r.id);
  return detail;
}

export async function getAdminGuideById(
  db: D1Database,
  id: string
): Promise<MachineGuideDetail | null> {
  const row = await db
    .prepare(
      `SELECT g.*,
              (SELECT url FROM machine_guide_images WHERE guide_id = g.id ORDER BY sort_order ASC LIMIT 1) AS cover_image
       FROM machine_guides g
       WHERE id = ?`
    )
    .bind(id)
    .first<GuideRow>();

  if (!row) return null;

  // The admin form needs both EN and JA fields, so we use `mapDetail` with 'en'
  // for the primary fields (title/description/etc.) by convention — the *_Ja
  // siblings still expose the JA values alongside them.
  const detail = mapDetail(row, 'en');

  const [imagesRes, specsRes, faqsRes, relatedRes] = await Promise.all([
    db
      .prepare(
        'SELECT id, url, alt_text, sort_order FROM machine_guide_images WHERE guide_id = ? ORDER BY sort_order ASC'
      )
      .bind(id)
      .all<{ id: string; url: string; alt_text: string | null; sort_order: number }>(),
    db
      .prepare(
        'SELECT id, label_en, label_ja, value_en, value_ja, unit, sort_order FROM machine_guide_specs WHERE guide_id = ? ORDER BY sort_order ASC'
      )
      .bind(id)
      .all<{
        id: string;
        label_en: string;
        label_ja: string;
        value_en: string;
        value_ja: string;
        unit: string | null;
        sort_order: number;
      }>(),
    db
      .prepare(
        'SELECT id, question_en, question_ja, answer_en, answer_ja, sort_order FROM machine_guide_faqs WHERE guide_id = ? ORDER BY sort_order ASC'
      )
      .bind(id)
      .all<{
        id: string;
        question_en: string;
        question_ja: string;
        answer_en: string;
        answer_ja: string;
        sort_order: number;
      }>(),
    db
      .prepare(
        'SELECT related_id FROM machine_guide_related WHERE parent_id = ? ORDER BY sort_order ASC'
      )
      .bind(id)
      .all<{ related_id: string }>(),
  ]);

  detail.images = (imagesRes.results ?? []).map((i) => ({
    url: i.url,
    alt: i.alt_text ?? undefined,
  }));
  detail.specs = (specsRes.results ?? []).map((s) => ({
    label: s.label_en,
    labelJa: s.label_ja,
    value: s.value_en,
    valueJa: s.value_ja,
    unit: s.unit ?? undefined,
  }));
  detail.faqs = (faqsRes.results ?? []).map((f) => ({
    question: f.question_en,
    questionJa: f.question_ja,
    answer: f.answer_en,
    answerJa: f.answer_ja,
  }));
  detail.relatedIds = (relatedRes.results ?? []).map((r) => r.related_id);

  return detail;
}

export async function getDistinctBrands(db: D1Database): Promise<string[]> {
  const { results } = await db
    .prepare("SELECT DISTINCT brand FROM machine_guides WHERE status = 'published' AND brand IS NOT NULL ORDER BY brand ASC")
    .bind()
    .all<{ brand: string }>();
  return (results ?? []).map((r) => r.brand);
}

export async function getDistinctTypes(db: D1Database): Promise<string[]> {
  const { results } = await db
    .prepare("SELECT DISTINCT type FROM machine_guides WHERE status = 'published' AND type IS NOT NULL ORDER BY type ASC")
    .bind()
    .all<{ type: string }>();
  return (results ?? []).map((r) => r.type);
}

export async function getAllPublishedGuideSlugs(
  db: D1Database
): Promise<Array<{ slug: string; updatedAt: string }>> {
  const { results } = await db
    .prepare("SELECT slug, updated_at FROM machine_guides WHERE status = 'published' ORDER BY updated_at DESC")
    .all<{ slug: string; updated_at: string }>();
  return (results ?? []).map((r) => ({ slug: r.slug, updatedAt: r.updated_at }));
}
