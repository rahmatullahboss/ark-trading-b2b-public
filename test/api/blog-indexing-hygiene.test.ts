import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as blog from '../../src/lib/blog';
import * as seo from '../../src/lib/seo';
import { sanitizeHtml } from '../../src/lib/sanitize';

const enBlogRoute = readFileSync(new URL('../../src/pages/en/blog/[slug].astro', import.meta.url), 'utf8');
const jaBlogRoute = readFileSync(new URL('../../src/pages/blog/[slug].astro', import.meta.url), 'utf8');
const dynamicSitemap = readFileSync(new URL('../../src/pages/dynamic-sitemap.xml.ts', import.meta.url), 'utf8');
const baseLayout = readFileSync(new URL('../../src/layouts/BaseLayout.astro', import.meta.url), 'utf8');
const articleSchema = readFileSync(new URL('../../src/components/ArticleSchema.astro', import.meta.url), 'utf8');

describe('blog indexing hygiene', () => {
  it('maps the legacy generic blog slug to the Incoterms canonical slug', () => {
    expect(blog.getCanonicalBlogSlug).toBeTypeOf('function');
    expect(blog.getStorageBlogSlug).toBeTypeOf('function');
    expect(blog.getCanonicalBlogSlug?.('blog')).toBe('incoterms-fas-fob-cfr-cif');
    expect(blog.getStorageBlogSlug?.('incoterms-fas-fob-cfr-cif')).toBe('blog');
  });

  it('redirects legacy article URLs and emits canonical slugs in the sitemap', () => {
    expect(enBlogRoute).toContain('getCanonicalBlogSlug');
    expect(jaBlogRoute).toContain('getCanonicalBlogSlug');
    expect(enBlogRoute).toContain('Astro.redirect(`/en/blog/${canonicalRequestedSlug}/`, 301)');
    expect(jaBlogRoute).toContain('Astro.redirect(`/blog/${canonicalRequestedSlug}/`, 301)');
    expect(dynamicSitemap).toContain('getCanonicalBlogSlug(post.slug)');
    expect(articleSchema).toContain('getCanonicalBlogSlug(article.slug)');
  });

  it('keeps BlogPosting identity URLs aligned with the trailing-slash page canonical', () => {
    expect(articleSchema).toContain("${getCanonicalBlogSlug(article.slug)}/");
    expect(articleSchema).toContain('"mainEntityOfPage": canonicalArticleUrl');
    expect(articleSchema).toContain('"@id": `${canonicalArticleUrl}#article`');
  });
});

describe('breadcrumb structured-data hygiene', () => {
  it('recognizes routes that provide their own breadcrumb schema', () => {
    const hasExplicitBreadcrumbSchema = (seo as typeof seo & {
      hasExplicitBreadcrumbSchema?: (pathname: string) => boolean;
    }).hasExplicitBreadcrumbSchema;

    expect(hasExplicitBreadcrumbSchema).toBeTypeOf('function');
    for (const pathname of [
      '/blog/incoterms-fas-fob-cfr-cif/',
      '/en/blog/incoterms-fas-fob-cfr-cif/',
      '/export/new-zealand/',
      '/en/export/new-zealand/',
      '/inventory/excavators/',
      '/en/inventory/komatsu-pc25-1-mini-excavator-62d22183/',
      '/inventory/brands/komatsu/',
      '/en/inventory/brands/yanmar/',
      '/machine-guide/caterpillar-307-excavator-for-sale-japan-export/',
      '/en/machine-guide/caterpillar-307-excavator-for-sale-japan-export/',
    ]) expect(hasExplicitBreadcrumbSchema?.(pathname)).toBe(true);

    for (const pathname of ['/', '/en/', '/blog/', '/inventory/', '/en/inventory/']) {
      expect(hasExplicitBreadcrumbSchema?.(pathname)).toBe(false);
    }
    expect(baseLayout).toContain('hasExplicitBreadcrumbSchema(Astro.url.pathname)');
  });
});
it('preserves one page H1 by demoting CMS article H1 at rendering only', () => {
  const content = '<H1 id="intro" onclick="bad()">Article heading</H1><h2>Section</h2><p>Details</p><script>bad()</script>';
  expect(sanitizeHtml(content, { demoteH1: true })).toBe('<h2 id="intro">Article heading</h2><h2>Section</h2><p>Details</p>');
  expect(sanitizeHtml(content)).toContain('<h1 id="intro">Article heading</h1>');
  expect(enBlogRoute).toContain('sanitizeHtml(post.content, { demoteH1: true })');
  expect(jaBlogRoute).toContain('sanitizeHtml(post.content, { demoteH1: true })');
});
