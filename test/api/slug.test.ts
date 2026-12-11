import { describe, expect, it } from 'vitest';
import { normalizeSlug, slugifyFromTitle } from '../../src/lib/slug';

describe('normalizeSlug', () => {
  it('lowercases and replaces spaces with hyphens', () => {
    expect(normalizeSlug('Hello World')).toBe('hello-world');
  });

  it('strips non-alphanumeric characters except hyphens', () => {
    expect(normalizeSlug('Hello!! World@@ 2026')).toBe('hello-world-2026');
  });

  it('collapses repeated hyphens', () => {
    expect(normalizeSlug('foo---bar')).toBe('foo-bar');
  });

  it('trims leading and trailing hyphens', () => {
    expect(normalizeSlug('---hello---')).toBe('hello');
  });

  it('returns empty string for input with no valid characters', () => {
    expect(normalizeSlug('!!!')).toBe('');
  });

  it('returns empty string for empty input', () => {
    expect(normalizeSlug('')).toBe('');
  });

  it('preserves already-valid slugs', () => {
    expect(normalizeSlug('cat-320dl')).toBe('cat-320dl');
  });
});

describe('slugifyFromTitle', () => {
  it('handles multi-word titles with numbers and letters', () => {
    expect(slugifyFromTitle('Caterpillar 320D L')).toBe('caterpillar-320d-l');
  });

  it('strips punctuation', () => {
    expect(slugifyFromTitle('Komatsu PC78-6 Excavator')).toBe('komatsu-pc78-6-excavator');
  });

  it('handles Japanese titles by stripping non-ASCII', () => {
    // Japanese characters fall outside [a-z0-9-] and are dropped
    expect(slugifyFromTitle('キャタピラー 307')).toBe('307');
  });
});
