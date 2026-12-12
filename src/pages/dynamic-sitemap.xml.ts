import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { SITE_DOMAIN } from '../lib/config';
import { getAllCategorySlugs } from '../lib/categoryContent';
import { getAllExportSlugs } from '../lib/exportContent';
import { getAllPublishedGuideSlugs } from '../lib/machineGuide';
import { getCanonicalBlogSlug } from '../lib/blog';
import { getBrandSitemapSlugs, getProductSitemapSlug } from '../lib/sitemap';

export const prerender = false;

function toIsoDate(value?: string | null): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

/** Build a <url> entry with optional hreflang alternates */
function buildUrl(jaLoc: string, enLoc: string, lastmod?: string): string {
  const hreflangJa = `<xhtml:link rel="alternate" hreflang="ja-JP" href="${jaLoc}"/>`;
  const hreflangEn = `<xhtml:link rel="alternate" hreflang="en-US" href="${enLoc}"/>`;
  const hreflangDefault = `<xhtml:link rel="alternate" hreflang="x-default" href="${jaLoc}"/>`;
  const lastmodTag = lastmod ? `<lastmod>${lastmod}</lastmod>` : '';

  return (
    `<url><loc>${jaLoc}</loc>${lastmodTag}${hreflangJa}${hreflangEn}${hreflangDefault}</url>` +
    `<url><loc>${enLoc}</loc>${lastmodTag}${hreflangJa}${hreflangEn}${hreflangDefault}</url>`
  );
}

export const GET: APIRoute = async () => {
  const [blogResult, productResult, galleryResult] = await Promise.all([
    env.DB.prepare("SELECT slug, created_at, updated_at FROM blog_posts WHERE status = 'published' ORDER BY created_at DESC").all<{ slug: string; created_at: string; updated_at: string | null }>(),
    env.DB.prepare("SELECT id, url_slug, brand, model, category, created_at, updated_at FROM products WHERE url_slug IS NOT NULL AND url_slug != '' AND COALESCE(status, 'in_stock') IN ('in_stock', 'new', 'sold_out', 'coming_soon') ORDER BY created_at DESC").all<{ id: string; url_slug: string | null; brand: string | null; model: string | null; category: string | null; created_at: string; updated_at: string | null }>(),
    env.DB.prepare("SELECT slug, created_at, updated_at FROM galleries WHERE status = 'published' ORDER BY created_at DESC").all<{ slug: string; created_at: string; updated_at: string | null }>(),
  ]);

  const entries: string[] = [];

  // Blog posts
  for (const post of blogResult.results ?? []) {
    const lastmod = toIsoDate(post.updated_at || post.created_at);
    const blogSlug = getCanonicalBlogSlug(post.slug);
    entries.push(buildUrl(
      `${SITE_DOMAIN}/blog/${blogSlug}/`,
      `${SITE_DOMAIN}/en/blog/${blogSlug}/`,
      lastmod,
    ));
  }

  // Products
  for (const product of productResult.results ?? []) {
    const lastmod = toIsoDate(product.updated_at || product.created_at);
    const productSlug = getProductSitemapSlug(product);
    entries.push(buildUrl(
      `${SITE_DOMAIN}/inventory/${productSlug}/`,
      `${SITE_DOMAIN}/en/inventory/${productSlug}/`,
      lastmod,
    ));
  }

  // Galleries
  for (const gallery of galleryResult.results ?? []) {
    const lastmod = toIsoDate(gallery.updated_at || gallery.created_at);
    entries.push(buildUrl(
      `${SITE_DOMAIN}/gallery/${gallery.slug}/`,
      `${SITE_DOMAIN}/en/gallery/${gallery.slug}/`,
      lastmod,
    ));
  }

  // --- Programmatic SEO Pages ---

  // Category landing pages
  for (const catSlug of getAllCategorySlugs()) {
    entries.push(buildUrl(
      `${SITE_DOMAIN}/inventory/${catSlug}/`,
      `${SITE_DOMAIN}/en/inventory/${catSlug}/`,
    ));
  }

  // Brand landing pages (auto-detected from DB)
  const brandResult = await env.DB.prepare(
    'SELECT DISTINCT brand FROM products WHERE brand IS NOT NULL AND brand != \'\' ORDER BY brand ASC'
  ).all<{ brand: string }>();

  for (const brandSlug of getBrandSitemapSlugs(
    (brandResult.results ?? []).map(({ brand }) => brand),
  )) {
    entries.push(buildUrl(
      `${SITE_DOMAIN}/inventory/brands/${brandSlug}/`,
      `${SITE_DOMAIN}/en/inventory/brands/${brandSlug}/`,
    ));
  }

  // Export destination directory and country pages
  entries.push(buildUrl(`${SITE_DOMAIN}/export/`, `${SITE_DOMAIN}/en/export/`));
  for (const countrySlug of getAllExportSlugs()) {
    entries.push(buildUrl(
      `${SITE_DOMAIN}/export/${countrySlug}/`,
      `${SITE_DOMAIN}/en/export/${countrySlug}/`,
    ));
  }

  // Machine guide pages
  const guideSlugs = await getAllPublishedGuideSlugs(env.DB);
  for (const { slug, updatedAt } of guideSlugs) {
    const lastmod = toIsoDate(updatedAt);
    entries.push(buildUrl(
      `${SITE_DOMAIN}/machine-guide/${slug}/`,
      `${SITE_DOMAIN}/en/machine-guide/${slug}/`,
      lastmod,
    ));
  }

  const body = `<?xml version="1.0" encoding="UTF-8"?>` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">` +
    entries.join('') +
    `</urlset>`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=300',
    },
  });
};
