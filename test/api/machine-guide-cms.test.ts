import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function read(path: string) {
  return readFileSync(new URL(path, import.meta.url), 'utf8');
}

const routeSource = read('../../src/routes/machineGuide.ts');
const listSource = read('../../src/admin/pages/MachineGuideList.tsx');
const helperSource = read('../../src/lib/machineGuide.ts');
const editSource = read('../../src/admin/pages/MachineGuideEdit.tsx');
const jaDetailSource = read('../../src/pages/machine-guide/[slug].astro');
const enDetailSource = read('../../src/pages/en/machine-guide/[slug].astro');

describe('machine guide CMS integration', () => {
  it('supports server-side admin list filtering, paging and cover images', () => {
    expect(routeSource).toContain("machineGuide.get('/admin/all'");
    expect(routeSource).toContain('g.status = ?');
    expect(routeSource).toContain('g.slug LIKE ?');
    expect(routeSource).toContain('cover_image');
    expect(routeSource).toContain('COUNT(*) OVER () AS total');
    expect(listSource).toContain('setTotal(body.total');
    expect(listSource).toContain('items.map((g) =>');
  });

  it('loads admin JSON fields safely and prevents self-related writes', () => {
    expect(routeSource).toContain('parseJsonValue');
    expect(routeSource).toContain('normalizeRelatedIds');
    expect(routeSource).toContain('id !== currentId');
  });

  it('exposes related guide details for public rendering', () => {
    expect(helperSource).toContain('relatedGuides: MachineGuideSummary[]');
    expect(helperSource).toContain('detail.relatedGuides');
    expect(helperSource).toContain('cover_image');
  });

  it('shows the real Japanese public route in the admin editor', () => {
    expect(editSource).not.toContain('arktrading.co.jp/ja/machine-guide/');
    expect(editSource).toContain('arktrading.co.jp/machine-guide/');
    expect(editSource).toContain('href={`/machine-guide/${form.slug}/`}');
  });

  it('uses the same TipTap editor as Marketing for both descriptions', () => {
    expect(editSource).toContain("import TipTapEditor from '../components/TipTapEditor'");
    expect(editSource).not.toContain("import RichTextEditor from '../components/RichTextEditor'");
    expect(editSource).toContain('content={form.descriptionEn}');
    expect(editSource).toContain('content={form.descriptionJa}');
  });

  it('respects page options on both public detail pages', () => {
    for (const source of [jaDetailSource, enDetailSource]) {
      expect(source).toContain('showInquiryButton');
      expect(source).toContain('showSpecsTable');
      expect(source).toContain('showFaqSection');
      expect(source).toContain('showRelatedMachines');
      expect(source).toContain('guide.relatedGuides');
    }
  });
});
