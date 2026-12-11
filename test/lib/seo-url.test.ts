import { describe, it, expect } from 'vitest';
import { normalizeHref } from '../../src/lib/siteSettingsParsers';
import { useTranslatedPath } from '../../src/i18n/utils';

describe('normalizeHref', () => {
  it('should append trailing slash to internal URLs without trailing slash', () => {
    expect(normalizeHref('/inventory')).toBe('/inventory/');
    expect(normalizeHref('/en/inventory')).toBe('/en/inventory/');
  });

  it('should preserve query parameters and place trailing slash correctly', () => {
    expect(normalizeHref('/inventory?category=excavator')).toBe('/inventory/?category=excavator');
  });

  it('should preserve hash anchors and place trailing slash correctly', () => {
    expect(normalizeHref('/en/services#shipping')).toBe('/en/services/#shipping');
  });

  it('should keep root path and paths with existing trailing slashes unchanged', () => {
    expect(normalizeHref('/')).toBe('/');
    expect(normalizeHref('/en/')).toBe('/en/');
    expect(normalizeHref('/inventory/')).toBe('/inventory/');
  });

  it('should leave external links, phone numbers, and emails unchanged', () => {
    expect(normalizeHref('https://google.com')).toBe('https://google.com');
    expect(normalizeHref('http://example.com/page')).toBe('http://example.com/page');
    expect(normalizeHref('tel:+817090727740')).toBe('tel:+817090727740');
    expect(normalizeHref('mailto:info@example.com')).toBe('mailto:info@example.com');
    expect(normalizeHref('#top')).toBe('#top');
  });
});

describe('useTranslatedPath', () => {
  it('should generate localized path with trailing slashes for Japanese', () => {
    const translatePath = useTranslatedPath('ja');
    expect(translatePath('/inventory')).toBe('/inventory/');
    expect(translatePath('/inventory?category=wheel_loader')).toBe('/inventory/?category=wheel_loader');
    expect(translatePath('/about#company')).toBe('/about/#company');
  });

  it('should generate localized path with trailing slashes for English', () => {
    const translatePath = useTranslatedPath('en');
    expect(translatePath('/inventory')).toBe('/en/inventory/');
    expect(translatePath('/inventory?category=wheel_loader')).toBe('/en/inventory/?category=wheel_loader');
    expect(translatePath('/about#company')).toBe('/en/about/#company');
  });
});
