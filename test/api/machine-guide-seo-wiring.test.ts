import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sanitizeHtml } from '../../src/lib/sanitize';

const read = (file: string) => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');

describe('machine guide search and enquiry wiring', () => {
  it('demotes CMS H1 without stripping useful content or preserving unsafe handlers', () => {
    const output = sanitizeHtml('<H1 onclick="bad()">Buying guide</H1><h3>Inspection</h3><script>bad()</script>', { demoteH1: true });
    expect(output).toBe('<h2>Buying guide</h2><h3>Inspection</h3>');
  });

  for (const prefix of ['', 'en/']) {
    it('uses the single page title, site contact settings and semantic specs: ' + (prefix || 'ja'), () => {
      const page = read('src/pages/' + prefix + 'machine-guide/[slug].astro');
      expect(page).toContain("sanitizeHtml(guide.description ?? '', { demoteH1: true })");
      expect(page).toContain("getSettingString(settings, 'whatsapp_number',");
      expect(page).toContain('https://wa.me/${whatsappNumber}?text=${whatsappPrefill}');
      expect(page).not.toContain('819012345678');
      expect(page).toContain('<th scope="row"');
      expect(page.match(/<h1\b/g)).toHaveLength(1);
    });

    it('preserves machine interest using the existing inquiry product field: ' + (prefix || 'ja'), () => {
      const page = read('src/pages/' + prefix + 'contact.astro');
      expect(page).toContain('resolveInquiryContext(url.searchParams,');
      expect(page).toContain('name="product" value={inquiryContext.subject} readonly');
      expect(page).toContain("product: (formData.get('product') as string) || undefined");
      expect(page).not.toContain('name="machine"');
    });
  }
});
