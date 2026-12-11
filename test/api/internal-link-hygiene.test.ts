import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function read(path: string) {
  return readFileSync(new URL(path, import.meta.url), 'utf8');
}

const footer = read('../../src/components/Footer.astro');
const header = read('../../src/components/Header.tsx');
const darkHeader = read('../../src/components/DarkHeader.tsx');
const jaAbout = read('../../src/pages/about.astro');
const enAbout = read('../../src/pages/en/about.astro');
const jaAccess = read('../../src/pages/access.astro');
const enAccess = read('../../src/pages/en/access.astro');
const jaServices = read('../../src/pages/services.astro');
const enServices = read('../../src/pages/en/services.astro');
const jaGallery = read('../../src/pages/gallery/index.astro');
const enGallery = read('../../src/pages/en/gallery/index.astro');
const jaBrand = read('../../src/pages/inventory/brands/[brand]/index.astro');
const enBrand = read('../../src/pages/en/inventory/brands/[brand]/index.astro');

describe('internal link hygiene', () => {
  it('links directly to the canonical trailing-slash contact route', () => {
    for (const source of [footer, header, darkHeader]) {
      expect(source).not.toContain('translatePath("/contact")');
      expect(source).toContain('translatePath("/contact/")');
    }

    for (const source of [jaAbout, jaAccess, jaServices]) {
      expect(source).not.toContain('href="/contact"');
    }
    for (const source of [enAbout, enAccess, enServices]) {
      expect(source).not.toContain('href="/en/contact"');
    }
  });

  it('links gallery cards directly to canonical trailing-slash detail URLs', () => {
    expect(jaGallery).toContain('href={`/gallery/${gallery.slug}/`}');
    expect(enGallery).toContain('href={`/en/gallery/${gallery.slug}/`}');
  });

  it('does not create broken category links for brand categories without SEO landing pages', () => {
    for (const source of [jaBrand, enBrand]) {
      expect(source).toContain('const categoryContent = getCategoryContent(cat);');
      expect(source).not.toContain('getCategoryContent(cat)?.slug || cat');
    }
  });

  it('does not expose a developer credit in the public footer', () => {
    expect(footer).not.toContain('Developed by');
    expect(footer).not.toContain('digitalcare.site');
    expect(footer).not.toContain('DigitalCare');
  });
});
