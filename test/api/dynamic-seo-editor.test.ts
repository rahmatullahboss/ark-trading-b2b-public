import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const siteSettingsSource = readFileSync(
  new URL('../../src/admin/pages/SiteSettings.tsx', import.meta.url),
  'utf8',
);

describe('dynamic SEO editor configuration', () => {
  it('keeps export, brand, and category overrides in the same multiline text format', () => {
    for (const key of ['export_page_overrides', 'brand_page_overrides', 'category_page_overrides']) {
      const fieldDefinition = new RegExp(`key: '${key}'[\\s\\S]{0,220}type: 'textarea'`);
      expect(siteSettingsSource).toMatch(fieldDefinition);
    }

    expect(siteSettingsSource).not.toContain('export_country_overrides');
  });
});
