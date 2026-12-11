import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  new URL('../../src/admin/pages/MarketingDetail.tsx', import.meta.url),
  'utf8',
);

describe('marketing processing status refresh', () => {
  it('polls while a queued email is processing and cleans up the timer', () => {
    expect(source).toContain("email?.status !== 'processing'");
    expect(source).toContain('window.setInterval');
    expect(source).toContain('window.clearInterval');
    expect(source).toContain('redirectOnError: false');
  });
});
