import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getExportCountry, getAllExportSlugs } from '../../src/lib/exportContent';

describe('source-backed export content', () => {
  it('adds a unique Bangladesh destination to the dynamic sitemap input', () => {
    const slugs = getAllExportSlugs();
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.filter(s => s === 'bangladesh')).toHaveLength(1);
  });
  for (const slug of ['bangladesh', 'australia']) {
    it('has bilingual content and official sources with quote-dependent shipping: ' + slug, () => {
      const page = getExportCountry(slug)!;
      expect(page.titleEn).toBeTruthy();
      expect(page.titleJa).toBeTruthy();
      expect(page.faqEn.length).toBeGreaterThan(1);
      expect(page.faqJa.length).toBe(page.faqEn.length);
      expect(page.importRegulationsEn.length).toBe(page.importRegulationsJa.length);
      expect(page.transitDays).toBe('Confirm with quote');
      expect(page.shippingMethods?.en).toBe('Confirm by unit');
      expect(page.officialSources?.length).toBe(3);
      expect(page.officialSources?.every(source => new URL(source.url).protocol === 'https:')).toBe(true);
    });
  }
  it('makes the directory reachable from footer and sitemap in both locales', () => {
    const read = (path: string) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
    expect(read('src/pages/export/index.astro')).toContain('locale="ja"');
    expect(read('src/pages/en/export/index.astro')).toContain('locale="en"');
    expect(read('src/components/ExportDestinationDirectory.astro')).toContain('EXPORT_COUNTRY_CONTENT.map');
    expect(read('src/components/Footer.astro')).toContain('translatePath("/export/")');
    expect(read('src/pages/dynamic-sitemap.xml.ts')).toContain('buildUrl(`${SITE_DOMAIN}/export/`, `${SITE_DOMAIN}/en/export/`)');
  });
  it('does not imply asbestos risk applies only to pre-2004 machines', () => {
    const page = getExportCountry('australia')!;
    expect(page.importRegulationsEn.join(' ')).toContain('regardless of machine age');
    expect(page.importRegulationsEn.join(' ')).not.toContain('pre-2004');
  });
});
