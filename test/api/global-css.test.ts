import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const globalCssPath = resolve(__dirname, '../../src/styles/global.css');
const globalCss = readFileSync(globalCssPath, 'utf-8');

/**
 * Pages that render rich-text content currently use the bare `prose` class from
 * Tailwind — but @tailwindcss/typography isn't installed, so the heading
 * styles only apply to selectors that are explicitly targeted.
 *
 * The H2/H3 rules below should be reused by every consumer of the rich-text
 * pipeline (blog, gallery, machine guide, services, marketing email, etc.).
 */
const REQUIRED_SELECTORS = [
  'admin-rich-text-editor',
  'blog-rich-content',
  'gallery-rich-content',
  'machine-guide-rich-content',
];

function hasRule(selector: string, tag: 'h2' | 'h3'): boolean {
  // Match a CSS rule like `.foo h2 { ... }` or `.foo h3 { ... }` where `foo`
  // contains the selector we care about. We scan the file for a block that
  // contains the selector token AND the tag, followed by `{` and at least
  // one style declaration.
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    `[^}]*\\.${escaped}[^{]*\\b${tag}\\b[^{]*\\{[^}]*font-size`,
    'i'
  );
  return re.test(globalCss);
}

describe('global.css — H2/H3 styles for rich-text content', () => {
  for (const selector of REQUIRED_SELECTORS) {
    it(`styles ${selector} h2 with a font-size`, () => {
      expect(hasRule(selector, 'h2')).toBe(true);
    });
    it(`styles ${selector} h3 with a font-size`, () => {
      expect(hasRule(selector, 'h3')).toBe(true);
    });
  }

  it('makes h2 visually larger than h3 in the shared content area', () => {
    // The selectors are grouped across multiple lines like:
    //   .admin-rich-text-editor .ProseMirror h2,
    //   .blog-rich-content h2,
    //   .gallery-rich-content h2 { ... }
    // We grab the block by matching `.blog-rich-content h2` (which may be
    // followed by a comma + more selectors before the opening brace).
    const block = (tag: 'h2' | 'h3'): string => {
      // Match `.blog-rich-content h2,` (in a selector list) OR `.blog-rich-content h2 {`.
      // Then walk to the next `{` and capture until `}`.
      const re = new RegExp(
        `\\.blog-rich-content\\s+${tag}\\s*,?[^{]*\\{([^}]*)\\}`,
        'i'
      );
      return globalCss.match(re)?.[1] ?? '';
    };
    const h2Block = block('h2');
    const h3Block = block('h3');
    expect(h2Block, 'expected .blog-rich-content h2 block').toBeTruthy();
    expect(h3Block, 'expected .blog-rich-content h3 block').toBeTruthy();
    const h2Size = parseFloat(h2Block.match(/font-size\s*:\s*([^;]+);/i)![1]!);
    const h3Size = parseFloat(h3Block.match(/font-size\s*:\s*([^;]+);/i)![1]!);
    expect(h2Size).toBeGreaterThan(h3Size);
  });
});

