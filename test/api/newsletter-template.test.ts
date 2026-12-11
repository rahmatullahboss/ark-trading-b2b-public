import { describe, expect, it } from 'vitest';

import { buildEmailShell } from '../../src/lib/newsletter';

describe('newsletter email shell', () => {
  it('supports animated image CTA for product alerts', () => {
    const html = buildEmailShell({
      locale: 'en',
      heading: 'Used Excavator',
      intro: 'A new inventory update is available.',
      bodyHtml: '<p>Body</p>',
      ctaLabel: 'View Photos',
      ctaUrl: 'https://arktrading.co.jp/en/inventory/123',
      unsubscribeToken: 'token-123',
      ctaImageUrl: 'https://arktrading.co.jp/api/upload/site-view-photos-cta.gif',
      ctaImageWidth: 320,
      ctaImageHeight: 108,
    });

    expect(html).toContain('src="https://arktrading.co.jp/api/upload/site-view-photos-cta.gif"');
    expect(html).toContain('alt="View Photos"');
    expect(html).toContain('max-width:320px');
    expect(html).toContain('https://arktrading.co.jp/en/inventory/123');
  });
});
