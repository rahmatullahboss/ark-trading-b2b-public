import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const editorPath = resolve(__dirname, '../../src/admin/components/TipTapEditor.tsx');
const editorSource = readFileSync(editorPath, 'utf-8');

describe('TipTapEditor font options', () => {
  it('exposes a FONT_FAMILIES list with at least 5 options', () => {
    // Look for a definition that looks like `const FONT_FAMILIES = [ ... ]`
    expect(editorSource).toMatch(/const\s+FONT_FAMILIES\s*=\s*\[/);
    // Slice from the FONT_FAMILIES definition to the next blank line + ']' marker
    // so we don't accidentally count FONT_SIZES entries too.
    const familiesSlice = editorSource.slice(
      editorSource.indexOf('const FONT_FAMILIES'),
      editorSource.indexOf('const FONT_SIZES') === -1
        ? editorSource.length
        : editorSource.indexOf('const FONT_SIZES')
    );
    const labels = familiesSlice.match(/label:\s*['"`][^'"`]+['"`]/g) ?? [];
    expect(labels.length, 'expected FONT_FAMILIES to have >= 5 entries').toBeGreaterThanOrEqual(5);
  });

  it('includes Japanese-friendly fonts (Noto Sans JP)', () => {
    expect(editorSource).toMatch(/Noto Sans JP/);
  });

  it('includes a serif option', () => {
    expect(editorSource).toMatch(/serif/i);
  });

  it('includes a monospace option', () => {
    expect(editorSource).toMatch(/monospace/i);
  });

  it('exposes a FONT_SIZES list with at least 8 size options (12 → 36+)', () => {
    expect(editorSource).toMatch(/const\s+FONT_SIZES\s*=\s*\[/);
    // Slice from FONT_SIZES to end of its array (or file end) to avoid bleed.
    const startIdx = editorSource.indexOf('const FONT_SIZES');
    // Find the matching closing bracket by looking for the array close after FONT_SIZES.
    // Easiest: slice 1.5 KB after the definition.
    const slice = editorSource.slice(startIdx, startIdx + 1500);
    const matches = slice.match(/label:\s*['"`]\d+px['"`]/g) ?? [];
    expect(matches.length, 'expected FONT_SIZES to have >= 8 entries').toBeGreaterThanOrEqual(8);
  });
});

describe('TipTapEditor — font family options for international content', () => {
  it('includes a heading font (display serif)', () => {
    // Marketing emails use distinct heading/body fonts; the picker should
    // include at least one display/heading option.
    const familiesSlice = editorSource.slice(
      editorSource.indexOf('const FONT_FAMILIES'),
      editorSource.indexOf('const FONT_SIZES') === -1
        ? editorSource.length
        : editorSource.indexOf('const FONT_SIZES')
    );
    const hasDisplay = /Playfair Display|Roboto Slab|Bebas Neue|Source Serif|Montserrat/i.test(familiesSlice);
    expect(hasDisplay, 'expected at least one display/heading font in FONT_FAMILIES').toBe(true);
  });
});

describe('TipTapEditor — text style scope covers all rich content', () => {
  it('h1 is intentionally excluded (admin editor only allows h2/h3)', () => {
    expect(editorSource).toMatch(/heading:\s*\{\s*levels:\s*\[\s*2,\s*3\s*\]/);
  });

  it('emits the FontFamily and FontSize attributes via the TextStyle extension', () => {
    // The custom RichTextStyle must add fontFamily + fontSize attributes.
    expect(editorSource).toMatch(/fontFamily:/);
    expect(editorSource).toMatch(/fontSize:/);
  });

  it('provides an explicit Paragraph control so legacy heading-heavy content can be normalized', () => {
    expect(editorSource).toContain('title="Paragraph"');
    expect(editorSource).toContain('.setParagraph().run()');
  });
});
