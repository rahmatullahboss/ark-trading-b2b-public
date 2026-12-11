import { useEffect, useState } from 'react';

type AdminGuide = {
  id: string;
  slug: string;
  brand: string;
  type: string;
  title_en: string;
  title_ja: string;
  status: 'draft' | 'published';
  updated_at: string;
  cover_image?: string | null;
};

const STATUS_OPTIONS = ['all', 'published', 'draft'] as const;

export default function MachineGuideList() {
  const [items, setItems] = useState<AdminGuide[]>([]);
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const pageSize = 20;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
        if (statusFilter !== 'all') params.set('status', statusFilter);
        if (search.trim()) params.set('q', search.trim());
        const res = await fetch(`/api/machine-guides/admin/all?${params.toString()}`, { credentials: 'include' });
        if (!res.ok) throw new Error(`Failed to load (${res.status})`);
        const body = await res.json() as { data: AdminGuide[]; total?: number };
        if (!cancelled) {
          setItems(body.data ?? []);
          setTotal(body.total ?? (body.data ?? []).length);
        }
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [page, statusFilter, search]);

  async function handleDelete(id: string) {
    if (!confirm('Delete this machine guide?')) return;
    const res = await fetch(`/api/machine-guides/${id}`, { method: 'DELETE', credentials: 'include' });
    if (res.ok) {
      setItems((prev) => prev.filter((g) => g.id !== id));
      setTotal((prev) => Math.max(prev - 1, 0));
    } else {
      alert('Failed to delete');
    }
  }

  return (
    <div className="p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Machine Guide</h1>
        <a
          href="/admin/machine-guide/new"
          className="rounded-md bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
        >
          + New Machine
        </a>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as (typeof STATUS_OPTIONS)[number]);
            setPage(1);
          }}
          className="rounded border border-slate-300 px-3 py-1.5 text-sm"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <input
          type="search"
          placeholder="Search title, slug, brand, series…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="flex-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
        />
      </div>

      {error && (
        <div className="mb-4 rounded border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-8 text-center text-sm text-slate-500">Loading…</div>
      ) : items.length === 0 ? (
        <div className="rounded border border-dashed border-slate-300 bg-white py-12 text-center">
          <p className="text-sm text-slate-500">No machine guides found.</p>
          <a
            href="/admin/machine-guide/new"
            className="mt-3 inline-block rounded bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            Add your first one
          </a>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Cover</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Brand</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((g) => (
                <tr key={g.id} className="border-t border-slate-100">
                  <td className="px-4 py-2">
                    {g.cover_image ? (
                      <img src={g.cover_image} alt="" className="h-12 w-16 rounded object-cover" />
                    ) : (
                      <div className="h-12 w-16 rounded bg-slate-100" />
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <div className="font-semibold text-slate-900">{g.title_en}</div>
                    <div className="text-xs text-slate-500">{g.title_ja}</div>
                    <div className="mt-1 font-mono text-[11px] text-slate-400">/{g.slug}</div>
                  </td>
                  <td className="px-4 py-2 text-slate-700">{g.brand}</td>
                  <td className="px-4 py-2 text-slate-700">{g.type}</td>
                  <td className="px-4 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        g.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {g.status}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-xs text-slate-500">
                    {new Date(g.updated_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <a
                      href={`/admin/machine-guide/${g.id}`}
                      className="mr-2 text-xs font-bold text-blue-600 hover:underline"
                    >Edit</a>
                    <button
                      onClick={() => handleDelete(g.id)}
                      className="text-xs font-bold text-red-600 hover:underline"
                    >Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > pageSize && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border border-slate-300 px-3 py-1 disabled:opacity-50"
          >← Prev</button>
          <span>Page {page} · {total} total</span>
          <button
            disabled={page * pageSize >= total || loading}
            onClick={() => setPage((p) => p + 1)}
            className="rounded border border-slate-300 px-3 py-1 disabled:opacity-50"
          >Next →</button>
        </div>
      )}
    </div>
  );
}
