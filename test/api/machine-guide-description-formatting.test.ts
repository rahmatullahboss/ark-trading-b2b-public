import { describe, expect, it } from 'vitest';
import { sanitizeHtml } from '../../src/lib/sanitize';

describe('Machine Guide rich text formatting', () => {
  it('preserves safe TipTap alignment, size, family and color styles for public rendering', () => {
    const html = '<p style="text-align: center"><span style="font-size: 18px; font-family: Inter, sans-serif; color: #334155">Formatted text</span></p>';
    const sanitized = sanitizeHtml(html);

    expect(sanitized).toContain('text-align: center');
    expect(sanitized).toContain('font-size: 18px');
    expect(sanitized).toContain('font-family: Inter, sans-serif');
    expect(sanitized).toContain('color: #334155');
  });

  it('preserves TipTap bold markup without allowing unsafe style payloads', () => {
    const html = '<p><strong>Bold when requested</strong><span style="color: red; background-image: url(javascript:alert(1))">safe color only</span></p>';
    const sanitized = sanitizeHtml(html);

    expect(sanitized).toContain('<strong>Bold when requested</strong>');
    expect(sanitized).toContain('color: red');
    expect(sanitized).not.toContain('background-image');
    expect(sanitized).not.toContain('javascript:');
  });
});
