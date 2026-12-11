/**
 * D1 Database Query Helpers
 *
 * Used by SSR Astro pages to fetch product data from D1.
 * All functions accept a D1Database instance from `cloudflare:workers` env.
 */

import { productUrlSlug } from './productSlug';

// ---------- Types ----------

export interface Product {
  id: string;
  name_en: string;
  name_ja: string;
  category: string;
  brand: string;
  model: string;
  year: string | null;
  condition: string | null;
  serial_number: string | null;
  operating_hours: string | null;
  mileage: string | null;
  weight: string | null;
  price: string | null;
  seo_meta_title?: string | null;
  seo_meta_description?: string | null;
  features?: string | null;
  thumbnail: string | null;
  status: string; // 'in_stock', 'sold_out', 'new', 'coming_soon'
  ref_number: string | null;
  yard_id: string | null;
  yard_name?: string | null;
  in_stock: number; // legacy 0 or 1
  is_featured: number;
  created_at: string;
  updated_at: string;
}

export interface Yard {
  id: string;
  name: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  url: string;
  sort_order: number;
}

export interface ProductListOptions {
  page?: number;
  limit?: number;
  category?: string;
  brand?: string;
  search?: string;
}

export interface ProductPagination {
  page: number;
  limit: number;
  total: number;
  inStockTotal: number;
  totalPages: number;
}

export interface PaginatedProductsResult {
  data: ProductView[];
  pagination: ProductPagination;
}

/** Mapped product ready for Astro template props */
export interface ProductView {
  slug: string;
  /** SEO-friendly URL slug of the form `category-model-ref`. */
  urlSlug: string;
  name: string;
  nameJa: string;
  category: string;
  brand: string;
  model: string;
  year?: string;
  condition?: string;
  serialNumber?: string;
  operatingHours?: string;
  mileage?: string;
  weight?: string;
  price?: string;
  seoMetaTitle?: string;
  seoMetaDescription?: string;
  features?: string;
  thumbnail?: string;
  status: string;
  refNumber?: string;
  yardId?: string;
  yardName?: string;
  inStock: boolean; // legacy for simple checks
  isFeatured: boolean;
  images: string[];
  createdAt?: string;
  // Legacy aliases for components expecting raw db columns
  id: string;
  name_en: string;
  name_ja: string;
  operating_hours?: string;
}

// ---------- Mappers ----------

function normalizeYardId(yardId: string | null | undefined): string | undefined {
  if (!yardId) return undefined;
  return yardId.trim().toLowerCase().replace(/\s+/g, '_');
}

function formatYardLabel(yardId: string | null | undefined): string | undefined {
  const normalizedYardId = normalizeYardId(yardId);
  if (!normalizedYardId) return undefined;

  return normalizedYardId
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') + (normalizedYardId.includes('yard') ? '' : ' Yard');
}

function mapProduct(row: Product & { url_slug?: string | null }, images: string[] = []): ProductView {
  const yardId = normalizeYardId(row.yard_id);

  return {
    slug: row.id,
    urlSlug: row.url_slug || productUrlSlug({
      id: row.id,
      brand: row.brand,
      model: row.model,
      category: row.category,
      refNumber: row.ref_number,
    }),
    name: row.name_en,
    nameJa: row.name_ja,
    category: row.category,
    brand: row.brand,
    model: row.model,
    year: row.year ?? undefined,
    condition: row.condition ?? undefined,
    serialNumber: row.serial_number ?? undefined,
    operatingHours: row.operating_hours ?? undefined,
    mileage: row.mileage ?? undefined,
    weight: row.weight ?? undefined,
    price: row.price ?? undefined,
    seoMetaTitle: row.seo_meta_title ?? undefined,
    seoMetaDescription: row.seo_meta_description ?? undefined,
    features: row.features ?? undefined,
    thumbnail: row.thumbnail ?? undefined,
    status: row.status || 'in_stock', // Default to in_stock for old data
    refNumber: row.ref_number ?? undefined,
    yardId,
    yardName: row.yard_name || formatYardLabel(row.yard_id),
    inStock: row.status ? (row.status === 'in_stock' || row.status === 'new') : row.in_stock === 1,
    isFeatured: row.is_featured === 1,
    images,
    createdAt: row.created_at,
    id: row.id,
    name_en: row.name_en,
    name_ja: row.name_ja,
    operating_hours: row.operating_hours ?? undefined
  };
}

export function getStockOrderBy(alias = 'p'): string {
  return `CASE
    WHEN COALESCE(${alias}.status, 'in_stock') = 'new' THEN 0
    WHEN COALESCE(${alias}.status, 'in_stock') = 'in_stock' AND ${alias}.in_stock = 1 THEN 1
    WHEN COALESCE(${alias}.status, 'in_stock') = 'coming_soon' THEN 2
    WHEN COALESCE(${alias}.status, 'in_stock') = 'sold_out' OR ${alias}.in_stock = 0 THEN 3
    ELSE 4
  END ASC, ${alias}.created_at DESC`;
}

// ---------- Queries ----------

export async function getYards(db: D1Database): Promise<Yard[]> {
  const { results } = await db.prepare('SELECT * FROM yards ORDER BY name ASC').all<Yard>();
  return results ?? [];
}

/** Get all products, optionally filtered by category */
export async function getProducts(
  db: D1Database,
  options?: { category?: string }
): Promise<ProductView[]> {
  let query = `SELECT p.*, y.name as yard_name FROM products p LEFT JOIN yards y ON LOWER(p.yard_id) = LOWER(y.id) ORDER BY ${getStockOrderBy('p')}`;
  const bindings: string[] = [];

  if (options?.category) {
    query = `SELECT p.*, y.name as yard_name FROM products p LEFT JOIN yards y ON LOWER(p.yard_id) = LOWER(y.id) WHERE p.category = ? ORDER BY ${getStockOrderBy('p')}`;
    bindings.push(options.category);
  }

  const stmt = bindings.length > 0
    ? db.prepare(query).bind(...bindings)
    : db.prepare(query);

  const { results } = await stmt.all<Product>();
  return (results ?? []).map(row => mapProduct(row));
}

/** Get paginated products with optional category, brand, and keyword filters. */
export async function getPaginatedProducts(
  db: D1Database,
  options: ProductListOptions = {}
): Promise<PaginatedProductsResult> {
  const page = Math.max(options.page ?? 1, 1);
  const limit = Math.min(Math.max(options.limit ?? 12, 1), 100);
  const offset = (page - 1) * limit;
  const conditions: string[] = [];
  const bindings: Array<string> = [];

  if (options.category) {
    conditions.push('category = ?');
    bindings.push(options.category);
  }

  if (options.brand) {
    conditions.push('LOWER(TRIM(brand)) = LOWER(TRIM(?))');
    bindings.push(options.brand);
  }

  if (options.search) {
    conditions.push('(p.name_en LIKE ? OR p.name_ja LIKE ? OR p.model LIKE ?)');
    bindings.push(`%${options.search}%`, `%${options.search}%`, `%${options.search}%`);
  }

  let query = 'SELECT p.*, y.name as yard_name FROM products p LEFT JOIN yards y ON LOWER(p.yard_id) = LOWER(y.id)';
  let countQuery = "SELECT COUNT(*) as total, COALESCE(SUM(CASE WHEN p.status IN ('in_stock', 'new') OR ((p.status IS NULL OR p.status = '') AND p.in_stock = 1) THEN 1 ELSE 0 END), 0) AS in_stock_total FROM products p";

  if (conditions.length > 0) {
    const whereClause = ` WHERE ${conditions.join(' AND ')}`;
    query += whereClause;
    countQuery += whereClause;
  }

  query += ` ORDER BY ${getStockOrderBy('p')} LIMIT ? OFFSET ?`;

  const [rowsResult, countResult] = await Promise.all([
    db.prepare(query).bind(...bindings, limit, offset).all<Product>(),
    db.prepare(countQuery).bind(...bindings).first<{ total: number; in_stock_total: number }>(),
  ]);

  const total = Number(countResult?.total ?? 0);

  return {
    data: (rowsResult.results ?? []).map(row => mapProduct(row)),
    pagination: {
      page,
      limit,
      total,
      inStockTotal: Number(countResult?.in_stock_total ?? 0),
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
  };
}

/** Get featured products for homepage */
export async function getFeaturedProducts(
  db: D1Database,
  limit: number = 6
): Promise<ProductView[]> {
  const { results } = await db
    .prepare(`SELECT p.*, y.name as yard_name FROM products p LEFT JOIN yards y ON LOWER(p.yard_id) = LOWER(y.id) WHERE p.is_featured = 1 ORDER BY ${getStockOrderBy('p')} LIMIT ?`)
    .bind(limit)
    .all<Product>();

  return (results ?? []).map(row => mapProduct(row));
}

/** Get latest products for homepage/news feed usage */
export async function getRecentProducts(
  db: D1Database,
  limit: number = 5
): Promise<Product[]> {
  const { results } = await db
    .prepare(`SELECT p.*, y.name as yard_name FROM products p LEFT JOIN yards y ON LOWER(p.yard_id) = LOWER(y.id) ORDER BY ${getStockOrderBy('p')} LIMIT ?`)
    .bind(limit)
    .all<Product>();

  return results ?? [];
}

/** Get a single product by ID/slug with its images */
export async function getProductBySlug(
  db: D1Database,
  slug: string
): Promise<ProductView | null> {
  const product = await db
    .prepare('SELECT p.*, y.name as yard_name FROM products p LEFT JOIN yards y ON LOWER(p.yard_id) = LOWER(y.id) WHERE p.id = ?')
    .bind(slug)
    .first<Product>();

  if (!product) return null;

  const { results: imageRows } = await db
    .prepare('SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order ASC')
    .bind(slug)
    .all<ProductImage>();

  const images = (imageRows ?? []).map(img => img.url);
  return mapProduct(product, images);
}

/** Get a single product by its SEO url_slug column with its images. */
export async function getProductByUrlSlug(
  db: D1Database,
  urlSlug: string
): Promise<ProductView | null> {
  const product = await db
    .prepare(
      `SELECT p.*, y.name as yard_name
       FROM products p
       LEFT JOIN yards y ON LOWER(p.yard_id) = LOWER(y.id)
       WHERE p.url_slug = ?`
    )
    .bind(urlSlug)
    .first<Product & { url_slug?: string | null }>();

  if (!product) return null;

  const { results: imageRows } = await db
    .prepare('SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order ASC')
    .bind(product.id)
    .all<ProductImage>();

  const images = (imageRows ?? []).map(img => img.url);
  return mapProduct(product, images);
}

/**
 * Fetch just the url_slug for a given product id.  Used by the legacy
 * UUID-URL redirect handler in /inventory/[id].astro so we can issue a
 * 301 to the SEO-friendly path without first loading the full product.
 */
export async function getProductUrlSlug(
  db: D1Database,
  id: string
): Promise<string | null> {
  const row = await db
    .prepare('SELECT url_slug FROM products WHERE id = ?')
    .bind(id)
    .first<{ url_slug: string | null }>();
  return row?.url_slug ?? null;
}

/**
 * Get the url_slug for a product id, computing it on the fly when the
 * column is null (e.g. a freshly imported row that hasn't been backfilled).
 * Used for /inventory/{uuid} legacy redirects.
 */
export async function getProductUrlSlugById(
  db: D1Database,
  id: string
): Promise<string | null> {
  const row = await db
    .prepare('SELECT id, url_slug, brand, model, category, ref_number FROM products WHERE id = ?')
    .bind(id)
    .first<{ id: string; url_slug: string | null; brand: string; model: string; category: string; ref_number: string | null }>();
  if (!row) return null;
  if (row.url_slug) return row.url_slug;
  return productUrlSlug({
    id: row.id,
    brand: row.brand,
    model: row.model,
    category: row.category,
    refNumber: row.ref_number,
  });
}
