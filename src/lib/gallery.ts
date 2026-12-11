/**
 * D1 Database Query Helpers for Gallery Albums
 */
import type { D1Database } from '@cloudflare/workers-types';

export interface GalleryAlbum {
  id: string;
  slug: string;
  title_en: string;
  title_ja: string;
  description_en: string | null;
  description_ja: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface GalleryImage {
  id: string;
  gallery_id: string;
  url: string;
  sort_order: number;
  created_at: string;
}

export interface GalleryAlbumView {
  id: string;
  slug: string;
  title: string;
  titleJa: string;
  description?: string;
  descriptionJa?: string;
  coverImage?: string;
  photoCount: number;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface GalleryAlbumDetail extends GalleryAlbumView {
  images: string[];
}

function mapGalleryAlbum(row: GalleryAlbum & { cover_image?: string | null; photo_count?: number | string }, locale: 'ja' | 'en' = 'ja'): GalleryAlbumView {
  return {
    id: row.id,
    slug: row.slug,
    title: locale === 'ja' ? row.title_ja : row.title_en,
    titleJa: row.title_ja,
    description: locale === 'ja' ? row.description_ja ?? undefined : row.description_en ?? undefined,
    descriptionJa: row.description_ja ?? undefined,
    coverImage: row.cover_image ?? undefined,
    photoCount: Number(row.photo_count ?? 0),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getPublishedGalleries(
  db: D1Database,
  locale: 'ja' | 'en' = 'ja',
  limit: number = 6
): Promise<GalleryAlbumView[]> {
  const { results } = await db.prepare(`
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
    LIMIT ?
  `).bind(limit).all<GalleryAlbum & { cover_image?: string | null; photo_count?: number | string }>();

  return (results ?? []).map((row) => mapGalleryAlbum(row, locale));
}

export async function getGalleryBySlug(
  db: D1Database,
  slug: string,
  locale: 'ja' | 'en' = 'ja'
): Promise<GalleryAlbumDetail | null> {
  const album = await db.prepare(`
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
  `).bind(slug).first<GalleryAlbum & { cover_image?: string | null; photo_count?: number | string }>();

  if (!album) return null;

  const { results: imageRows } = await db.prepare(
    'SELECT * FROM gallery_images WHERE gallery_id = ? ORDER BY sort_order ASC'
  ).bind(album.id).all<GalleryImage>();

  const mapped = mapGalleryAlbum(album, locale);
  return {
    ...mapped,
    images: (imageRows ?? []).map((image) => image.url),
  };
}

export async function getAdminGalleryById(
  db: D1Database,
  id: string
): Promise<(GalleryAlbum & { images: GalleryImage[] }) | null> {
  const album = await db.prepare('SELECT * FROM galleries WHERE id = ?').bind(id).first<GalleryAlbum>();
  if (!album) return null;

  const { results: imageRows } = await db.prepare(
    'SELECT * FROM gallery_images WHERE gallery_id = ? ORDER BY sort_order ASC'
  ).bind(id).all<GalleryImage>();

  return {
    ...album,
    images: imageRows ?? [],
  };
}

export async function getRecentGalleryItems(
  db: D1Database,
  locale: 'ja' | 'en' = 'ja',
  limit: number = 5
): Promise<GalleryAlbumView[]> {
  return getPublishedGalleries(db, locale, limit);
}
