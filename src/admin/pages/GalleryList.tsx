import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Edit, Trash2, Images } from 'lucide-react';
import { toast } from 'sonner';
import AdminPagination from '../components/AdminPagination';
import { formatSiteDate } from '../../lib/datetime';

const PAGE_SIZE = 10;

export default function GalleryList() {
  const [galleries, setGalleries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const fetchGalleries = async () => {
    try {
      const res = await fetch('/api/gallery/admin/all');
      const data = (await res.json()) as { data?: any[] };
      setGalleries(data.data || []);
      setPage(1);
    } catch {
      toast.error('Failed to load galleries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGalleries();
  }, []);

  const totalPages = Math.max(Math.ceil(galleries.length / PAGE_SIZE), 1);
  const visibleGalleries = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return galleries.slice(start, start + PAGE_SIZE);
  }, [galleries, page]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const deleteGallery = async (id: string) => {
    if (!confirm('Are you sure you want to delete this gallery?')) return;
    try {
      const res = await fetch(`/api/gallery/${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Gallery deleted');
        fetchGalleries();
      } else {
        toast.error('Failed to delete gallery');
      }
    } catch {
      toast.error('Network error');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading galleries...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800">Gallery</h2>
        <Link
          to="/gallery/new"
          className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
        >
          <Plus size={20} /> Add Gallery
        </Link>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-6 py-4 font-medium text-slate-600">Cover</th>
                <th className="px-6 py-4 font-medium text-slate-600">Title (EN)</th>
                <th className="px-6 py-4 font-medium text-slate-600">Photos</th>
                <th className="px-6 py-4 font-medium text-slate-600">Status</th>
                <th className="px-6 py-4 font-medium text-slate-600">Date</th>
                <th className="px-6 py-4 font-medium text-slate-600 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {galleries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    No galleries found. Add your first gallery album.
                  </td>
                </tr>
              ) : (
                visibleGalleries.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      {g.cover_image ? (
                        <img src={g.cover_image} alt={g.title_en} className="w-16 h-12 object-cover rounded" />
                      ) : (
                        <div className="w-16 h-12 bg-slate-100 rounded flex items-center justify-center text-slate-400 text-xs text-center border">
                          <Images size={16} />
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-slate-800 font-medium">{g.title_en}</td>
                    <td className="px-6 py-4 text-slate-600">{g.photo_count || 0}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          g.status === 'published' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {g.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      {formatSiteDate(g.created_at, 'ja-JP', { month: 'numeric' })}
                    </td>
                    <td className="px-6 py-4 flex items-center justify-end gap-3 h-20">
                      <Link to={`/gallery/${g.id}`} className="text-blue-600 hover:text-blue-800">
                        <Edit size={18} />
                      </Link>
                      <button onClick={() => deleteGallery(g.id)} className="text-red-500 hover:text-red-700">
                        <Trash2 size={18} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          label={`Showing ${(page - 1) * PAGE_SIZE + 1}-${Math.min(page * PAGE_SIZE, galleries.length)} of ${galleries.length} galleries`}
        />
      </div>
    </div>
  );
}
