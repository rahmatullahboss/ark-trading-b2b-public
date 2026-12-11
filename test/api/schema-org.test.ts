import { describe, expect, it } from 'vitest';

import { buildHomepageSchema } from '../../src/lib/schemaOrg';

describe('homepage schema', () => {
  it('includes consistent organization identity signals', () => {
    const schema = buildHomepageSchema();
    const graph = (schema['@graph'] ?? []) as Array<Record<string, any>>;
    const organization = graph.find((item) => Array.isArray(item['@type']) && item['@type'].includes('Organization'));

    expect(organization).toBeTruthy();
    expect(organization?.foundingDate).toBe('2012-10');
    expect(organization?.sameAs).toEqual([
      'https://www.facebook.com/ArkTradingJP',
      'https://www.instagram.com/arktrading.jp/',
    ]);
    expect(organization?.identifier).toBe('JP-29384820');
    expect(organization?.email).toBe('info@arktrading.co.jp');
    expect(organization?.telephone).toBe('+817090727740');
  });

  it('does not include deprecated website search action markup', () => {
    const schema = buildHomepageSchema();
    const graph = (schema['@graph'] ?? []) as Array<Record<string, any>>;
    const website = graph.find((item) => item['@type'] === 'WebSite');

    expect(website?.potentialAction).toBeUndefined();
  });
});
