import { useEffect, useState } from 'react';
import TipTapEditor from '../components/TipTapEditor';
import MediaLibrarySelector from '../components/MediaLibrarySelector';
import { MACHINE_GUIDE_TYPES } from '../../lib/machineGuide';

type Spec = { labelEn: string; labelJa: string; valueEn: string; valueJa: string; unit?: string };
type Faq = { questionEn: string; questionJa: string; answerEn: string; answerJa: string };
type Image = { url: string; altText?: string };
type PageOptions = {
  showInquiryButton: boolean;
  showSpecsTable: boolean;
  showFaqSection: boolean;
  showRelatedMachines: boolean;
  featuredOnHomepage: boolean;
};
type RelatedMachine = { id: string; slug: string; brand: string; type: string; title_en: string };

const BRAND_OPTIONS = [
  'Caterpillar', 'Komatsu', 'Hitachi', 'Kobelco', 'Volvo',
  'Yanmar', 'Kubota', 'Case', 'JCB', 'John Deere', 'Other',
];

const DEFAULT_PAGE_OPTIONS: PageOptions = {
  showInquiryButton: true,
  showSpecsTable: true,
  showFaqSection: true,
  showRelatedMachines: true,
  featuredOnHomepage: false,
};

type FormState = {
  id?: string;
  slug: string;
  brand: string;
  type: string;
  modelSeries: string;
  modelNumber: string;
  weightClass: string;
  productionYears: string;
  exportFrom: string;
  titleEn: string;
  titleJa: string;
  descriptionEn: string;
  descriptionJa: string;
  metaTitleEn: string;
  metaTitleJa: string;
  metaDescriptionEn: string;
  metaDescriptionJa: string;
  status: 'draft' | 'published';
  images: Image[];
  specs: Spec[];
  faqs: Faq[];
  tags: string[];
  relatedIds: string[];
  pageOptions: PageOptions;
};

const EMPTY: FormState = {
  slug: '',
  brand: 'Caterpillar',
  type: 'excavator',
  modelSeries: '',
  modelNumber: '',
  weightClass: '',
  productionYears: '',
  exportFrom: '',
  titleEn: '',
  titleJa: '',
  descriptionEn: '',
  descriptionJa: '',
  metaTitleEn: '',
  metaTitleJa: '',
  metaDescriptionEn: '',
  metaDescriptionJa: '',
  status: 'draft',
  images: [],
  specs: [],
  faqs: [],
  tags: [],
  relatedIds: [],
  pageOptions: { ...DEFAULT_PAGE_OPTIONS },
};

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function MachineGuideEdit() {
  // Read :id from the URL
  const id = window.location.pathname.match(/\/machine-guide\/([^/]+)/)?.[1];

  const [form, setForm] = useState<FormState>(EMPTY);
  const [loading, setLoading] = useState(id && id !== 'new');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [relatedDetails, setRelatedDetails] = useState<RelatedMachine[]>([]);
  const [relatedPickerOpen, setRelatedPickerOpen] = useState(false);

  // Load existing record
  useEffect(() => {
    if (!id || id === 'new') return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/machine-guides/admin/${id}`, { credentials: 'include' });
        if (!res.ok) throw new Error(`Failed to load (${res.status})`);
        const body = await res.json() as { data: any };
        if (cancelled) return;
        const d = body.data;
        setForm({
          id: d.id,
          slug: d.slug,
          brand: d.brand,
          type: d.type,
          modelSeries: d.model_series ?? '',
          modelNumber: d.model_number ?? '',
          weightClass: d.weight_class ?? '',
          productionYears: d.production_years ?? '',
          exportFrom: d.export_from ?? '',
          titleEn: d.title_en,
          titleJa: d.title_ja ?? '',
          descriptionEn: d.description_en ?? '',
          descriptionJa: d.description_ja ?? '',
          metaTitleEn: d.meta_title_en ?? '',
          metaTitleJa: d.meta_title_ja ?? '',
          metaDescriptionEn: d.meta_description_en ?? '',
          metaDescriptionJa: d.meta_description_ja ?? '',
          status: d.status,
          images: (d.images ?? []).map((i: any) => ({ url: i.url, altText: i.alt_text ?? '' })),
          specs: (d.specs ?? []).map((s: any) => ({
            labelEn: s.label_en, labelJa: s.label_ja ?? '',
            valueEn: s.value_en, valueJa: s.value_ja ?? '',
            unit: s.unit ?? '',
          })),
          faqs: (d.faqs ?? []).map((f: any) => ({
            questionEn: f.question_en, questionJa: f.question_ja ?? '',
            answerEn: f.answer_en, answerJa: f.answer_ja ?? '',
          })),
          tags: Array.isArray(d.tags) ? d.tags : (d.tags ? JSON.parse(d.tags) : []),
          relatedIds: Array.isArray(d.related_ids) ? d.related_ids : [],
          pageOptions: { ...DEFAULT_PAGE_OPTIONS, ...(d.page_options ?? {}) },
        });
        setRelatedDetails(d.related_details ?? []);
        setSlugTouched(true);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Auto-slug from title (only if user hasn't manually edited)
  useEffect(() => {
    if (slugTouched) return;
    setForm((f) => ({ ...f, slug: slugify(f.titleEn) }));
  }, [form.titleEn, slugTouched]);

  // ── Save handler ───────────────────────────────────────────────────────────
  async function save(asPublished: boolean) {
    setSaving(true);
    setError(null);
    try {
      // Strip the local `id` from the payload — the server identifies the row
      // from the URL, not the body, and an extra `id` in the body would leak
      // a client-side value into the database.
      const { id: _ignoreId, ...rest } = form;
      const payload = {
        ...rest,
        status: asPublished ? 'published' as const : 'draft' as const,
        // Keep rows that have an English label/value — JA is optional and may be empty.
        specs: form.specs.filter((s) => s.labelEn && s.valueEn),
        faqs: form.faqs.filter((f) => f.questionEn && f.answerEn),
        // De-dupe tags and drop empties.
        tags: Array.from(new Set(form.tags.map((t) => t.trim()).filter(Boolean))),
      };
      const url = form.id ? `/api/machine-guides/${form.id}` : '/api/machine-guides';
      const method = form.id ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as { error?: string; message?: string };
        if (res.status === 409) throw new Error('Slug already in use — pick a different one.');
        throw new Error(body.error ?? body.message ?? `Save failed (${res.status})`);
      }
      const body = await res.json() as { id?: string };
      if (!form.id && body.id) {
        // Redirect to the edit page of the new record
        window.location.href = `/admin/machine-guide/${body.id}`;
        return;
      }
      setSavedAt(new Date().toLocaleTimeString());
      setForm((f) => ({ ...f, status: payload.status }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  // ── Spec / FAQ row helpers ───────────────────────────────────────────────
  function addSpec() { setForm((f) => ({ ...f, specs: [...f.specs, { labelEn: '', labelJa: '', valueEn: '', valueJa: '', unit: '' }] })); }
  function updateSpec(i: number, patch: Partial<Spec>) { setForm((f) => ({ ...f, specs: f.specs.map((s, idx) => idx === i ? { ...s, ...patch } : s) })); }
  function removeSpec(i: number) { setForm((f) => ({ ...f, specs: f.specs.filter((_, idx) => idx !== i) })); }
  function moveSpec(i: number, dir: -1 | 1) { setForm((f) => { const j = i + dir; if (j < 0 || j >= f.specs.length) return f; const next = [...f.specs]; [next[i], next[j]] = [next[j], next[i]]; return { ...f, specs: next }; }); }

  function addFaq() { setForm((f) => ({ ...f, faqs: [...f.faqs, { questionEn: '', questionJa: '', answerEn: '', answerJa: '' }] })); }
  function updateFaq(i: number, patch: Partial<Faq>) { setForm((f) => ({ ...f, faqs: f.faqs.map((q, idx) => idx === i ? { ...q, ...patch } : q) })); }
  function removeFaq(i: number) { setForm((f) => ({ ...f, faqs: f.faqs.filter((_, idx) => idx !== i) })); }
  function moveFaq(i: number, dir: -1 | 1) { setForm((f) => { const j = i + dir; if (j < 0 || j >= f.faqs.length) return f; const next = [...f.faqs]; [next[i], next[j]] = [next[j], next[i]]; return { ...f, faqs: next }; }); }

  function addImageFromLibrary(urls: string[]) {
    setForm((f) => ({
      ...f,
      images: [
        ...f.images,
        ...urls.map((url) => ({ url, altText: '' })),
      ],
    }));
    setMediaOpen(false);
  }
  function removeImage(i: number) { setForm((f) => ({ ...f, images: f.images.filter((_, idx) => idx !== i) })); }
  function moveImage(i: number, dir: -1 | 1) { setForm((f) => { const j = i + dir; if (j < 0 || j >= f.images.length) return f; const next = [...f.images]; [next[i], next[j]] = [next[j], next[i]]; return { ...f, images: next }; }); }

  // ── Slug regex feedback ───────────────────────────────────────────────────
  const slugValid = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug);

  if (loading) return <div className="p-8">Loading…</div>;

  return (
    <div className="p-8">
      {/* Top bar */}
      <div className="mb-6 flex items-center justify-between">
        <nav className="text-sm text-slate-500">
          <a href="/admin/machine-guide" className="hover:text-slate-700">Machine Guide</a>
          <span className="mx-2">›</span>
          <span className="font-medium text-slate-700">{form.id ? 'Edit' : 'New'}</span>
        </nav>
        <div className="flex gap-2">
          <button
            onClick={() => save(false)}
            disabled={saving || !slugValid}
            className="rounded border border-slate-300 px-4 py-1.5 text-sm font-bold text-slate-700 hover:border-slate-500 disabled:opacity-50"
          >Save Draft</button>
          <button
            onClick={() => save(true)}
            disabled={saving || !slugValid}
            className="rounded bg-amber-500 px-4 py-1.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >⚡ Publish</button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>
      )}
      {savedAt && (
        <div className="mb-4 rounded border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm text-emerald-700">Saved at {savedAt}</div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Left: form cards */}
        <div className="flex flex-col gap-4">
          {/* Basic Info */}
          <Card title="Basic Information">
            <Field label="URL Slug *">
              <div className="flex items-stretch overflow-hidden rounded border border-slate-300">
                <span className="bg-slate-100 px-3 py-2 text-xs text-slate-500">arktrading.co.jp/machine-guide/</span>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) => { setSlugTouched(true); setForm((f) => ({ ...f, slug: e.target.value })); }}
                  className="flex-1 px-3 py-2 text-sm font-mono"
                />
              </div>
              {!slugValid && form.slug && (
                <p className="mt-1 text-xs text-red-600">Slug must be lowercase letters, numbers, and hyphens only.</p>
              )}
            </Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Title (English) *">
                <input
                  type="text"
                  value={form.titleEn}
                  onChange={(e) => setForm((f) => ({ ...f, titleEn: e.target.value }))}
                  className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </Field>
              <Field label="Title (Japanese) *">
                <input
                  type="text"
                  value={form.titleJa}
                  onChange={(e) => setForm((f) => ({ ...f, titleJa: e.target.value }))}
                  className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </Field>
            </div>
          </Card>

          {/* Classification + Hero Meta */}
          <Card title="Machine Classification">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Brand *">
                <select
                  value={form.brand}
                  onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                  className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                >
                  {BRAND_OPTIONS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </Field>
              <Field label="Type *">
                <select
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                  className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                >
                  {MACHINE_GUIDE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Model Series">
                <input type="text" value={form.modelSeries} onChange={(e) => setForm((f) => ({ ...f, modelSeries: e.target.value }))} className="w-full rounded border border-slate-300 px-3 py-2 text-sm" />
              </Field>
              <Field label="Model Number">
                <input type="text" value={form.modelNumber} onChange={(e) => setForm((f) => ({ ...f, modelNumber: e.target.value }))} className="w-full rounded border border-slate-300 px-3 py-2 text-sm" />
              </Field>
            </div>
            <div className="mt-4 border-t border-slate-200 pt-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-500">Hero Meta</h3>
              <div className="grid gap-4 md:grid-cols-3">
                <Field label="Weight Class"><input type="text" placeholder="e.g. 7-ton" value={form.weightClass} onChange={(e) => setForm((f) => ({ ...f, weightClass: e.target.value }))} className="w-full rounded border border-slate-300 px-3 py-2 text-sm" /></Field>
                <Field label="Production Years"><input type="text" placeholder="e.g. 1999 – 2012" value={form.productionYears} onChange={(e) => setForm((f) => ({ ...f, productionYears: e.target.value }))} className="w-full rounded border border-slate-300 px-3 py-2 text-sm" /></Field>
                <Field label="Export From"><input type="text" placeholder="e.g. Nagoya, Japan" value={form.exportFrom} onChange={(e) => setForm((f) => ({ ...f, exportFrom: e.target.value }))} className="w-full rounded border border-slate-300 px-3 py-2 text-sm" /></Field>
              </div>
            </div>
          </Card>

          {/* Specs */}
          <Card title="Technical Specifications" actions={<button onClick={addSpec} className="rounded border border-slate-300 px-2 py-0.5 text-xs">+ Add Row</button>}>
            {form.specs.length === 0 ? (
              <p className="text-sm text-slate-500">No specs yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                    <th className="px-2 py-1">Label (EN)</th>
                    <th className="px-2 py-1">Label (JA)</th>
                    <th className="px-2 py-1">Value (EN)</th>
                    <th className="px-2 py-1">Value (JA)</th>
                    <th className="px-2 py-1">Unit</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {form.specs.map((s, i) => (
                    <tr key={i}>
                      <td><input value={s.labelEn} onChange={(e) => updateSpec(i, { labelEn: e.target.value })} className="w-full rounded border border-slate-300 px-2 py-1 text-sm" /></td>
                      <td><input value={s.labelJa} onChange={(e) => updateSpec(i, { labelJa: e.target.value })} className="w-full rounded border border-slate-300 px-2 py-1 text-sm" /></td>
                      <td><input value={s.valueEn} onChange={(e) => updateSpec(i, { valueEn: e.target.value })} className="w-full rounded border border-slate-300 px-2 py-1 text-sm" /></td>
                      <td><input value={s.valueJa} onChange={(e) => updateSpec(i, { valueJa: e.target.value })} className="w-full rounded border border-slate-300 px-2 py-1 text-sm" /></td>
                      <td><input value={s.unit} onChange={(e) => updateSpec(i, { unit: e.target.value })} className="w-20 rounded border border-slate-300 px-2 py-1 text-sm" /></td>
                      <td className="px-2 text-right">
                        <button onClick={() => moveSpec(i, -1)} className="mr-1 text-xs">↑</button>
                        <button onClick={() => moveSpec(i, 1)} className="mr-2 text-xs">↓</button>
                        <button onClick={() => removeSpec(i)} className="text-xs text-red-600">×</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          {/* Description */}
          <Card title="Page Description">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-500">English</h3>
            <TipTapEditor
              label="Description (English)"
              content={form.descriptionEn}
              onChange={(v) => setForm((f) => ({ ...f, descriptionEn: v }))}
              placeholder="Write the English machine guide description..."
              minHeightClassName="min-h-[280px]"
            />
            <h3 className="mb-2 mt-4 text-xs font-bold uppercase tracking-widest text-slate-500">Japanese</h3>
            <TipTapEditor
              label="Description (Japanese)"
              content={form.descriptionJa}
              onChange={(v) => setForm((f) => ({ ...f, descriptionJa: v }))}
              placeholder="Write the Japanese machine guide description..."
              minHeightClassName="min-h-[280px]"
            />
          </Card>

          {/* FAQ */}
          <Card title="FAQ Section" actions={<button onClick={addFaq} className="rounded border border-slate-300 px-2 py-0.5 text-xs">+ Add FAQ</button>}>
            {form.faqs.map((q, i) => (
              <div key={i} className="mb-3 rounded border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-widest text-blue-600">Q</span>
                  <div>
                    <button onClick={() => moveFaq(i, -1)} className="mr-1 text-xs">↑</button>
                    <button onClick={() => moveFaq(i, 1)} className="mr-2 text-xs">↓</button>
                    <button onClick={() => removeFaq(i)} className="text-xs text-red-600">×</button>
                  </div>
                </div>
                <input value={q.questionEn} onChange={(e) => updateFaq(i, { questionEn: e.target.value })} placeholder="Question (EN)" className="mb-2 w-full rounded border border-slate-300 px-2 py-1 text-sm" />
                <input value={q.questionJa} onChange={(e) => updateFaq(i, { questionJa: e.target.value })} placeholder="Question (JA)" className="mb-2 w-full rounded border border-slate-300 px-2 py-1 text-sm" />
                <textarea value={q.answerEn} onChange={(e) => updateFaq(i, { answerEn: e.target.value })} placeholder="Answer (EN)" className="mb-2 w-full rounded border border-slate-300 px-2 py-1 text-sm" rows={2} />
                <textarea value={q.answerJa} onChange={(e) => updateFaq(i, { answerJa: e.target.value })} placeholder="Answer (JA)" className="w-full rounded border border-slate-300 px-2 py-1 text-sm" rows={2} />
              </div>
            ))}
          </Card>

          {/* Images */}
          <Card title="Machine Images">
            <div className="grid grid-cols-4 gap-3">
              {form.images.map((img, i) => (
                <div key={i} className="relative">
                  <img src={img.url} alt="" className="aspect-square w-full rounded object-cover" />
                  {i === 0 && <span className="absolute left-1 top-1 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">COVER</span>}
                  <div className="mt-1 flex justify-between">
                    <button onClick={() => moveImage(i, -1)} className="text-xs">↑</button>
                    <button onClick={() => moveImage(i, 1)} className="text-xs">↓</button>
                    <button onClick={() => removeImage(i)} className="text-xs text-red-600">×</button>
                  </div>
                </div>
              ))}
              <button
                onClick={() => setMediaOpen(true)}
                className="flex aspect-square items-center justify-center rounded border-2 border-dashed border-slate-300 text-xs text-slate-500 hover:border-amber-500"
              >+ Add Image</button>
            </div>
          </Card>
        </div>

        {/* Right: side panels */}
        <aside className="flex flex-col gap-4">
          <Card title="Publish Settings">
            <div className="flex items-center justify-between py-2 text-sm">
              <span className="text-slate-500">Status</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${form.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{form.status}</span>
            </div>
            <div className="flex items-center justify-between py-2 text-sm">
              <span className="text-slate-500">Language</span>
              <span className="text-xs">EN + 日本語</span>
            </div>
            {form.id && (
              <div className="mt-3 flex flex-col gap-1.5">
                <a href={`/machine-guide/${form.slug}/`} target="_blank" rel="noreferrer" className="block w-full rounded border border-slate-300 py-2 text-center text-xs font-bold text-slate-700 hover:border-slate-500">Preview (JA)</a>
                <a href={`/en/machine-guide/${form.slug}/`} target="_blank" rel="noreferrer" className="block w-full rounded border border-slate-300 py-2 text-center text-xs font-bold text-slate-700 hover:border-slate-500">Preview (EN)</a>
              </div>
            )}
          </Card>

          <Card title="SEO Preview">
            <div className="rounded border border-slate-200 bg-slate-50 p-3 text-sm">
              <div className="text-blue-700 font-medium truncate">{form.metaTitleEn || form.titleEn || 'Untitled'}</div>
              <div className="font-mono text-xs text-emerald-700 truncate">arktrading.co.jp/machine-guide/{form.slug || '…'}/</div>
              <div className="text-xs text-slate-600 line-clamp-2">{(form.metaDescriptionEn || form.descriptionEn || '').replace(/<[^>]+>/g, '').slice(0, 160)}</div>
            </div>
            <div className="mt-3">
              <Field label="Meta Title">
                <input type="text" value={form.metaTitleEn} onChange={(e) => setForm((f) => ({ ...f, metaTitleEn: e.target.value }))} className="w-full rounded border border-slate-300 px-2 py-1 text-sm" />
                <CharCount value={form.metaTitleEn} max={60} />
              </Field>
              <Field label="Meta Description">
                <textarea value={form.metaDescriptionEn} onChange={(e) => setForm((f) => ({ ...f, metaDescriptionEn: e.target.value }))} className="w-full rounded border border-slate-300 px-2 py-1 text-sm" rows={3} />
                <CharCount value={form.metaDescriptionEn} max={160} />
              </Field>
            </div>
          </Card>

          {/* Tags / Keywords */}
          <Card title="Tags / Keywords">
            <div className="flex flex-wrap gap-1.5">
              {form.tags.map((tag, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-xs">
                  {tag}
                  <button
                    type="button"
                    aria-label={`Remove ${tag}`}
                    onClick={() => setForm((f) => ({ ...f, tags: f.tags.filter((_, idx) => idx !== i) }))}
                    className="text-slate-400 hover:text-red-600"
                  >×</button>
                </span>
              ))}
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    const v = tagInput.trim();
                    if (v && !form.tags.includes(v) && form.tags.length < 50) {
                      setForm((f) => ({ ...f, tags: [...f.tags, v] }));
                    }
                    setTagInput('');
                  } else if (e.key === 'Backspace' && !tagInput && form.tags.length > 0) {
                    setForm((f) => ({ ...f, tags: f.tags.slice(0, -1) }));
                  }
                }}
                placeholder={form.tags.length >= 50 ? 'Max 50 tags' : '+ Add tag'}
                disabled={form.tags.length >= 50}
                className="w-32 rounded border border-dashed border-slate-300 px-2 py-0.5 text-xs focus:border-amber-500 focus:outline-none"
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-500">Press Enter or comma to add. Used for search & related machines.</p>
          </Card>

          {/* Related Machines */}
          <Card
            title="Related Machines"
            actions={
              <button
                type="button"
                onClick={() => form.id ? setRelatedPickerOpen(true) : alert('Save the guide first before adding related machines.')}
                className="rounded border border-slate-300 px-2 py-0.5 text-xs"
              >+ Add</button>
            }
          >
            {relatedDetails.length === 0 ? (
              <p className="text-xs text-slate-500">No related machines yet.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {relatedDetails.map((m) => (
                  <li key={m.id} className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs">
                    <div>
                      <div className="font-bold text-slate-800">{m.brand} {m.title_en}</div>
                      <div className="text-[11px] text-slate-500">{m.type} · /{m.slug}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setForm((f) => ({ ...f, relatedIds: f.relatedIds.filter((rid) => rid !== m.id) }));
                        setRelatedDetails((d) => d.filter((x) => x.id !== m.id));
                      }}
                      className="text-slate-400 hover:text-red-600"
                    >×</button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Page Options */}
          <Card title="Page Options">
            <Toggle
              label="Show Inquiry Button"
              on={form.pageOptions.showInquiryButton}
              onChange={(v) => setForm((f) => ({ ...f, pageOptions: { ...f.pageOptions, showInquiryButton: v } }))}
            />
            <Toggle
              label="Show Specs Table"
              on={form.pageOptions.showSpecsTable}
              onChange={(v) => setForm((f) => ({ ...f, pageOptions: { ...f.pageOptions, showSpecsTable: v } }))}
            />
            <Toggle
              label="Show FAQ Section"
              on={form.pageOptions.showFaqSection}
              onChange={(v) => setForm((f) => ({ ...f, pageOptions: { ...f.pageOptions, showFaqSection: v } }))}
            />
            <Toggle
              label="Show Related Machines"
              on={form.pageOptions.showRelatedMachines}
              onChange={(v) => setForm((f) => ({ ...f, pageOptions: { ...f.pageOptions, showRelatedMachines: v } }))}
            />
            <Toggle
              label="Featured on Homepage"
              on={form.pageOptions.featuredOnHomepage}
              onChange={(v) => setForm((f) => ({ ...f, pageOptions: { ...f.pageOptions, featuredOnHomepage: v } }))}
            />
          </Card>
        </aside>
      </div>

      {mediaOpen && (
        <MediaLibrarySelector
          isOpen={mediaOpen}
          onSelect={addImageFromLibrary}
          onClose={() => setMediaOpen(false)}
        />
      )}

      {relatedPickerOpen && (
        <RelatedPicker
          open={relatedPickerOpen}
          onClose={() => setRelatedPickerOpen(false)}
          excludeIds={form.relatedIds}
          onPick={(m) => {
            setForm((f) => ({ ...f, relatedIds: [...f.relatedIds, m.id] }));
            setRelatedDetails((d) => [...d, m]);
          }}
        />
      )}
    </div>
  );
}

// ── Local UI primitives (scoped to this file for v1) ───────────────────────

function Card({ title, actions, children }: { title: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
        <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500">{title}</h2>
        {actions}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-xs font-bold uppercase tracking-widest text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function CharCount({ value, max }: { value: string; max: number }) {
  const n = value.length;
  const color = n <= max ? 'text-emerald-600' : n <= max + 10 ? 'text-amber-600' : 'text-red-600';
  return <div className={`mt-1 text-right text-xs ${color}`}>{n} / {max}</div>;
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between border-b border-slate-100 py-2 text-sm last:border-b-0">
      <span className="text-slate-700">{label}</span>
      <span
        role="switch"
        aria-checked={on}
        tabIndex={0}
        onClick={() => onChange(!on)}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onChange(!on); } }}
        className={`relative inline-block h-[18px] w-[34px] cursor-pointer rounded-full transition-colors ${on ? 'bg-amber-500' : 'bg-slate-300'}`}
      >
        <span
          className={`absolute top-[3px] left-[3px] h-3 w-3 rounded-full bg-white transition-all ${on ? 'left-[19px]' : 'left-[3px]'}`}
        />
      </span>
    </label>
  );
}

function RelatedPicker({
  open,
  onClose,
  onPick,
  excludeIds,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (m: RelatedMachine) => void;
  excludeIds: string[];
}) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<RelatedMachine[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const r = await fetch(`/api/machine-guides?pageSize=50`, { credentials: 'include' });
        const body = (r.ok ? await r.json() : { items: [] }) as { items?: RelatedMachine[] };
        if (!cancelled) setItems(body.items ?? []);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open]);

  const filtered = items
    .filter((m) => !excludeIds.includes(m.id))
    .filter((m) => {
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (m.title_en?.toLowerCase().includes(q)) || (m.brand?.toLowerCase().includes(q)) || (m.type?.toLowerCase().includes(q)) || (m.slug?.toLowerCase().includes(q));
    })
    .slice(0, 50);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md overflow-hidden rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
          <h2 className="text-sm font-bold uppercase tracking-widest text-slate-700">Add Related Machine</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">×</button>
        </div>
        <div className="p-4">
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, brand, type, or slug…"
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
          />
          <div className="mt-3 max-h-72 overflow-y-auto">
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-500">Loading…</p>
            ) : filtered.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No matches.</p>
            ) : (
              filtered.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => { onPick(m); onClose(); }}
                  className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-slate-50"
                >
                  <div>
                    <div className="font-bold text-slate-800">{m.brand} {m.title_en}</div>
                    <div className="text-[11px] text-slate-500">{m.type} · /{m.slug}</div>
                  </div>
                  <span className="text-amber-500">＋</span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
