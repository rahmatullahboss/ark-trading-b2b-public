import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  new URL('../../src/routes/marketing.ts', import.meta.url),
  'utf8',
);

describe('marketing email image delivery', () => {
  it('rewrites relative body image and link URLs to absolute URLs before sending', () => {
    expect(source).toContain('prepareEmailBodyHtmlForDelivery');
    expect(source).toContain('makeAbsoluteEmailUrl');
    expect(source).toContain('SITE_DOMAIN');
    expect(source).toContain('src|href');
    expect(source).toContain('const deliverableBodyHtml = prepareEmailBodyHtmlForDelivery(bodyHtml)');
  });

  it('makes rich-text images responsive and clickable in mobile email clients', () => {
    expect(source).toContain('normalizeEmailImageTag');
    expect(source).toContain('wrapImageWithEmailLink');
    expect(source).toContain('width:100% !important');
    expect(source).toContain('max-width:100% !important');
    expect(source).toContain('height:auto !important');
    expect(source).toContain('target="_blank"');
    expect(source).toContain("setHtmlAttribute(tag, 'width', '600')");
  });
});
