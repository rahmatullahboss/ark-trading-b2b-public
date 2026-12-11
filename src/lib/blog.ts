/**
 * D1 Database Query Helpers for Blog Posts
 */
import type { D1Database } from '@cloudflare/workers-types';

export interface BlogPost {
  id: string;
  slug: string;
  title_en: string;
  title_ja: string;
  content_en: string;
  content_ja: string;
  status: string;
  thumbnail: string | null;
  created_at: string;
  updated_at: string;
}

export interface BlogPostView {
  slug: string;
  title: string;
  titleJa: string;
  content: string;
  thumbnail?: string;
  publishedAt: string;
}

const BLOG_SLUG_ALIASES: Record<string, string> = {
  blog: 'incoterms-fas-fob-cfr-cif',
};

const BLOG_STORAGE_SLUGS = Object.fromEntries(
  Object.entries(BLOG_SLUG_ALIASES).map(([storageSlug, canonicalSlug]) => [canonicalSlug, storageSlug]),
) as Record<string, string>;

export function getCanonicalBlogSlug(slug: string): string {
  return BLOG_SLUG_ALIASES[slug] ?? slug;
}

export function getStorageBlogSlug(slug: string): string {
  return BLOG_STORAGE_SLUGS[slug] ?? slug;
}

export function normalizeThumbnail(thumbnail: string | null): string | undefined {
  if (!thumbnail) return undefined;

  const invalidMarkers = ['pub-your-cloudflare-r2-link.r2.dev', 'placeholder.jpg'];
  return invalidMarkers.some((marker) => thumbnail.includes(marker)) ? undefined : thumbnail;
}

function mapBlogPost(row: BlogPost, locale: 'ja' | 'en' = 'ja'): BlogPostView {
  return {
    slug: getCanonicalBlogSlug(row.slug),
    title: locale === 'ja' ? row.title_ja : row.title_en,
    titleJa: row.title_ja,
    content: locale === 'ja' ? row.content_ja : row.content_en,
    thumbnail: normalizeThumbnail(row.thumbnail),
    publishedAt: row.created_at,
  };
}

/** Get all published blog posts */
export async function getBlogPosts(
  db: D1Database,
  locale: 'ja' | 'en' = 'ja'
): Promise<BlogPostView[]> {
  const { results } = await db
    .prepare("SELECT * FROM blog_posts WHERE status = 'published' ORDER BY created_at DESC")
    .all<BlogPost>();

  return (results ?? []).map(row => mapBlogPost(row, locale));
}

/** Get a single blog post by slug */
export async function getBlogPostBySlug(
  db: D1Database,
  slug: string,
  locale: 'ja' | 'en' = 'ja'
): Promise<BlogPostView | null> {
  const post = await getRawBlogPostBySlug(db, slug);

  if (!post) return null;
  return mapBlogPost(post, locale);
}

export async function getRawBlogPostBySlug(
  db: D1Database,
  slug: string
): Promise<BlogPost | null> {
  const query = "SELECT * FROM blog_posts WHERE slug = ? AND status = 'published'";
  const storageSlug = getStorageBlogSlug(slug);

  const direct = await db.prepare(query).bind(slug).first<BlogPost>();
  if (direct) return direct;

  if (storageSlug !== slug) {
    const legacy = await db.prepare(query).bind(storageSlug).first<BlogPost>();
    if (legacy) return legacy;
  }

  return null;
}
