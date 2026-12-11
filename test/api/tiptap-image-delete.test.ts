import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  new URL('../../src/admin/components/TipTapEditor.tsx', import.meta.url),
  'utf8',
);

describe('marketing rich text inline image controls', () => {
  it('exposes a toolbar button to delete the selected inline image', () => {
    expect(source).toContain('Trash2');
    expect(source).toContain('deleteSelectedImage');
    expect(source).toContain("editor.isActive('image')");
    expect(source).toContain('deleteSelection().run()');
    expect(source).toContain('Delete selected image');
  });
});
