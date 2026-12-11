/**
 * categories.ts
 * Read/write helpers for the `categories` table (D1).
 *
 * Auto-seeds the six legacy category slugs that already exist in
 * `products.category` (excavator, mini_excavator, wheel_loader, forklift,
 * used_car, others) on first call so the admin can immediately add more
 * categories without a manual migration step.
 *
 * The `slug` is the stable identifier (it matches `products.category`),
 * so editing a category updates the visible label/order/status only, never
 * the underlying slug. Create a new category when a different slug is needed.
 */

export interface Category {
  id: string;
  slug: string;
  label_en: string;
  label_ja: string;
  sort_order: number;
  is_active: number; // 0 or 1
  created_at: string;
  updated_at: string;
}

export interface CategoryView {
  id: string;
  slug: string;
  labelEn: string;
  labelJa: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CategoryInput {
  slug: string;
  label_en: string;
  label_ja: string;
  sort_order?: number;
  is_active?: boolean;
}

/**
 * The original set of slugs that pre-existed in `products.category` and
 * any seeded inventory data. Inserted once on first call.
 */
export const SEED_CATEGORIES: CategoryInput[] = [
  { slug: 'excavator',     label_en: 'Excavator',     label_ja: '油圧ショベル',   sort_order: 10, is_active: true },
  { slug: 'mini_excavator', label_en: 'Mini Excavator', label_ja: 'ミニショベル',   sort_order: 20, is_active: true },
  { slug: 'wheel_loader',   label_en: 'Wheel Loader',  label_ja: 'ホイールローダー', sort_order: 30, is_active: true },
  { slug: 'forklift',       label_en: 'Forklift',      label_ja: 'フォークリフト', sort_order: 40, is_active: true },
  { slug: 'used_car',       label_en: 'Used Car',      label_ja: '乗用車',         sort_order: 50, is_active: true },
  { slug: 'tractor',        label_en: 'Tractor',       label_ja: 'トラクター',     sort_order: 60, is_active: true },
  { slug: 'dump_truck',     label_en: 'Dump Truck',    label_ja: '商用トラック',   sort_order: 70, is_active: true },
  { slug: 'generator',      label_en: 'Generator',     label_ja: '発電機',         sort_order: 80, is_active: true },
  { slug: 'others',         label_en: 'Others',        label_ja: 'その他',         sort_order: 999, is_active: true },
];

function mapCategory(row: Category): CategoryView {
  return {
    id: row.id,
    slug: row.slug,
    labelEn: row.label_en,
    labelJa: row.label_ja,
    sortOrder: row.sort_order,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function generateId(): string {
  // crypto.randomUUID is available in Cloudflare Workers runtime
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return 'cat_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

/**
 * Idempotently seed the legacy categories if the table is empty. Safe to
 * call on every request — performs a single SELECT first.
 */
export async function ensureCategoriesSeeded(db: D1Database): Promise<void> {
  // Defensive: tolerate test mocks that don't expose .first() directly on
  // the prepared statement.  Some tests stub prepare() to return a chainable
  // bind() that doesn't add .first() at the root level — falling back to
  // .bind().first() keeps the seed path functional in both production and
  // tests without forcing every mock to be exhaustively typed.
  let existing: { slug: string } | null = null;
  try {
    existing = await db
      .prepare('SELECT slug FROM categories LIMIT 1')
      .first<{ slug: string }>();
  } catch {
    existing = await db
      .prepare('SELECT slug FROM categories LIMIT 1')
      .bind()
      .first<{ slug: string }>();
  }

  if (existing) return; // already populated

  for (const c of SEED_CATEGORIES) {
    const id = generateId();
    await db
      .prepare(
        `INSERT OR IGNORE INTO categories
           (id, slug, label_en, label_ja, sort_order, is_active)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(id, c.slug, c.label_en, c.label_ja, c.sort_order ?? 0, (c.is_active ?? true) ? 1 : 0)
      .run();
  }
}

/** Get all categories (admin — includes inactive). Ordered by sort_order, then label. */
export async function getAllCategories(db: D1Database): Promise<CategoryView[]> {
  await ensureCategoriesSeeded(db);
  const { results } = await db
    .prepare(
      'SELECT * FROM categories ORDER BY sort_order ASC, label_en ASC',
    )
    .all<Category>();
  return (results ?? []).map(mapCategory);
}

/** Get only active categories — for public dropdowns / filters. */
export async function getActiveCategories(db: D1Database): Promise<CategoryView[]> {
  await ensureCategoriesSeeded(db);
  const { results } = await db
    .prepare(
      'SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, label_en ASC',
    )
    .all<Category>();
  return (results ?? []).map(mapCategory);
}

/** Get a single category by id. */
export async function getCategoryById(db: D1Database, id: string): Promise<CategoryView | null> {
  const row = await db
    .prepare('SELECT * FROM categories WHERE id = ?')
    .bind(id)
    .first<Category>();
  return row ? mapCategory(row) : null;
}

/** Get a single category by slug. */
export async function getCategoryBySlug(db: D1Database, slug: string): Promise<CategoryView | null> {
  const row = await db
    .prepare('SELECT * FROM categories WHERE slug = ?')
    .bind(slug)
    .first<Category>();
  return row ? mapCategory(row) : null;
}

/** Create a new category. Throws if the slug already exists. */
export async function createCategory(db: D1Database, input: CategoryInput): Promise<CategoryView> {
  const slug = (input.slug || slugify(input.label_en || input.label_ja || '')).trim();
  if (!slug) throw new Error('Category slug is required');
  if (!input.label_en?.trim()) throw new Error('English label is required');
  if (!input.label_ja?.trim()) throw new Error('Japanese label is required');

  const id = generateId();
  const sortOrder = input.sort_order ?? 100;
  const isActive = input.is_active ?? true;

  try {
    await db
      .prepare(
        `INSERT INTO categories
           (id, slug, label_en, label_ja, sort_order, is_active)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(id, slug, input.label_en.trim(), input.label_ja.trim(), sortOrder, isActive ? 1 : 0)
      .run();
  } catch (err: any) {
    if (String(err?.message || '').includes('UNIQUE')) {
      throw new Error(`A category with slug "${slug}" already exists`);
    }
    throw err;
  }

  const created = await getCategoryById(db, id);
  if (!created) throw new Error('Failed to load created category');
  return created;
}

/** Update a category. Returns the updated record. */
export async function updateCategory(
  db: D1Database,
  id: string,
  patch: Partial<CategoryInput>,
): Promise<CategoryView> {
  const existing = await getCategoryById(db, id);
  if (!existing) throw new Error('Category not found');

  const requestedSlug = patch.slug?.trim();
  if (requestedSlug && requestedSlug !== existing.slug) {
    throw new Error('Category slug cannot be changed after creation. Create a new category instead.');
  }

  const next = {
    slug: existing.slug,
    label_en: patch.label_en?.trim() ?? existing.labelEn,
    label_ja: patch.label_ja?.trim() ?? existing.labelJa,
    sort_order: patch.sort_order ?? existing.sortOrder,
    is_active: patch.is_active ?? existing.isActive,
  };

  try {
    await db
      .prepare(
        `UPDATE categories
            SET slug = ?, label_en = ?, label_ja = ?, sort_order = ?, is_active = ?,
                updated_at = CURRENT_TIMESTAMP
          WHERE id = ?`,
      )
      .bind(next.slug, next.label_en, next.label_ja, next.sort_order, next.is_active ? 1 : 0, id)
      .run();
  } catch (err: any) {
    if (String(err?.message || '').includes('UNIQUE')) {
      throw new Error(`A category with slug "${next.slug}" already exists`);
    }
    throw err;
  }

  const updated = await getCategoryById(db, id);
  if (!updated) throw new Error('Failed to load updated category');
  return updated;
}

/**
 * Delete a category. Refuses if any product still references its slug so
 * the admin can never orphan inventory data silently.
 */
export async function deleteCategory(db: D1Database, id: string): Promise<{ deleted: boolean; inUse: number }> {
  const existing = await getCategoryById(db, id);
  if (!existing) return { deleted: false, inUse: 0 };

  const usage = await db
    .prepare('SELECT COUNT(*) as total FROM products WHERE category = ?')
    .bind(existing.slug)
    .first<{ total: number }>();

  const inUse = Number(usage?.total ?? 0);
  if (inUse > 0) {
    return { deleted: false, inUse };
  }

  await db.prepare('DELETE FROM categories WHERE id = ?').bind(id).run();
  return { deleted: true, inUse: 0 };
}
