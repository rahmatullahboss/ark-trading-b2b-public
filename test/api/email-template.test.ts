import { describe, expect, it } from 'vitest';

import { buildInquiryReplyHtml } from '../../src/lib/email';

describe('inquiry reply email template', () => {
  it('renders site-relative images as absolute URLs', () => {
    const html = buildInquiryReplyHtml({
      subject: 'Quote Update',
      message: 'Here is the latest update.',
      representativeImageUrl: '/api/upload/site-owner-chairman.jpg',
      signatureImageUrl: '/api/upload/signature.png',
    });

    expect(html).toContain('https://arktrading.co.jp/api/upload/site-owner-chairman.jpg');
    expect(html).toContain('https://arktrading.co.jp/api/upload/signature.png');
  });

  it('renders mobile-safe fluid images and signature block', () => {
    const html = buildInquiryReplyHtml({
      subject: 'Quote Update',
      message: 'Line one\nLine two',
      representativeImageUrl: 'https://example.com/rep.jpg',
      representativeName: 'Ark Trading Team',
      representativeTitle: 'Managing Member',
      companyName: 'Ark Trading LLC.',
      replyEmail: 'info@arktrading.co.jp',
    });

    expect(html).toContain('display:block; width:100%; max-width:592px; height:auto;');
    expect(html).toContain('Line one<br />Line two');
    expect(html).toContain('Managing Member');
    expect(html).toContain('mailto:info@arktrading.co.jp');
  });
});
