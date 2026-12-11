import { describe, expect, it } from 'vitest';
import { formatSiteDate, formatSiteDateKey, formatSiteDateSlash, SITE_TIME_ZONE } from '../../src/lib/datetime';

describe('datetime helpers', () => {
  it('uses Asia/Tokyo as the site timezone', () => {
    expect(SITE_TIME_ZONE).toBe('Asia/Tokyo');
  });

  it('formats date boundaries using Tokyo time instead of UTC', () => {
    const value = '2026-04-05T16:30:00.000Z';

    expect(formatSiteDateKey(value)).toBe('2026-04-06');
    expect(formatSiteDateSlash(value)).toBe('2026/04/06');
    expect(formatSiteDate(value, 'en-US')).toContain('April');
  });
});
