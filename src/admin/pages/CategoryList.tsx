import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Edit, Trash2, Tag } from 'lucide-react';
import { toast } from 'sonner';
import AdminPagination from '../components/AdminPagination';
import ConfirmModal from '../components/ConfirmModal';

const PAGE_SIZE = 12;

interface AdminCategory {
  id: string;
  slug: string;
  labelEn: string;
  labelJa: string;
  sortOrder: number;
  isActive: boolean;
}

export default function CategoryList() {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pendingDelete, setPendingDelete] = useState<AdminCategory | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/categories/admin/all');
      const data = (await res.json()) as { data?: AdminCategory[] };
      if (res.ok) {
        setCategories(data.data || []);
        setPage(1);
      } else {
        toast.error('Failed to load categories');
      }
    } catch {
      toast.error('Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/categories/${pendingDelete.id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Category deleted');
        setPendingDelete(null);
        fetchCategories();
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error || 'Failed to delete');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(Math.ceil(categories.length / PAGE_SIZE), 1);
  const visibleCategories = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return categories.slice(start, start + PAGE_SIZE);
  }, [page, categories]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Categories</h2>
          <p className="text-sm text-slate-500 mt-1">
            Manage the product categories shown in admin filters and on the public site.
          </p>
        </div>
        <Link
          to="/categories/new"
          className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
        >
          <Plus size={20} /> Add Category
        </Link>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-6 py-4 font-semibold">Label (EN)</th>
                <th className="px-6 py-4 font-semibold">Label (JA)</th>
                <th className="px-6 py-4 font-semibold">Slug</th>
                <th className="px-6 py-4 font-semibold">Sort</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    Loading categories...
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    <Tag className="inline-block mb-2 text-slate-400" size={28} />
                    <p>No categories yet. Add your first category.</p>
                  </td>
                </tr>
              ) : (
                visibleCategories.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4 font-medium text-slate-800">{c.labelEn}</td>
                    <td className="px-6 py-4 text-slate-700">{c.labelJa}</td>
                    <td className="px-6 py-4 text-slate-600 font-mono text-xs">{c.slug}</td>
                    <td className="px-6 py-4 text-slate-600">{c.sortOrder}</td>
                    <td className="px-6 py-4">
                      {c.isActive ? (
                        <span className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs font-bold">
                          Active
                        </span>
                      ) : (
                        <span className="bg-slate-100 text-slate-700 px-2 py-1 rounded text-xs font-bold">
                          Hidden
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 flex items-center gap-3">
                      <Link to={`/categories/${c.id}`} className="text-blue-600 hover:text-blue-800">
                        <Edit size={18} />
                      </Link>
                      <button
                        onClick={() => setPendingDelete(c)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 size={18} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {!loading && categories.length > 0 && (
          <AdminPagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            label={`Showing ${(page - 1) * PAGE_SIZE + 1}-${Math.min(
              page * PAGE_SIZE,
              categories.length,
            )} of ${categories.length} categories`}
          />
        )}
      </div>

      <ConfirmModal
        isOpen={!!pendingDelete}
        title="Delete category"
        message={
          pendingDelete
            ? `Delete "${pendingDelete.labelEn}" (${pendingDelete.slug})? Categories currently used by any product cannot be removed.`
            : ''
        }
        confirmText={deleting ? 'Deleting...' : 'Delete'}
        cancelText="Cancel"
        variant="danger"
        onCancel={() => !deleting && setPendingDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
