import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Edit, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import AdminPagination from '../components/AdminPagination';

const PAGE_SIZE = 12;

export default function PartnerList() {
  const [partners, setPartners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetchPartners();
  }, []);

  const fetchPartners = async () => {
    try {
      const res = await fetch('/api/partners/admin/all');
      const data = (await res.json()) as { data?: any[] };
      if (res.ok) {
        setPartners(data.data || []);
        setPage(1);
      }
    } catch (e) {
      toast.error('Failed to load partners');
    } finally {
      setLoading(false);
    }
  };

  const deletePartner = async (id: string) => {
    if (!confirm('Are you sure you want to delete this partner?')) return;
    try {
      const res = await fetch(`/api/partners/${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Partner deleted');
        fetchPartners();
      } else {
        toast.error('Failed to delete');
      }
    } catch (e) {
      toast.error('Network error');
    }
  };

  const totalPages = Math.max(Math.ceil(partners.length / PAGE_SIZE), 1);
  const visiblePartners = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return partners.slice(start, start + PAGE_SIZE);
  }, [page, partners]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800">Partners</h2>
        <Link 
          to="/partners/new" 
          className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
        >
          <Plus size={20} /> Add Partner
        </Link>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-6 py-4 font-semibold">Logo</th>
              <th className="px-6 py-4 font-semibold">Name</th>
              <th className="px-6 py-4 font-semibold">Link URL</th>
              <th className="px-6 py-4 font-semibold">Status</th>
              <th className="px-6 py-4 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500">Loading partners...</td></tr>
            ) : partners.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500">No partners found. Add your first partner.</td></tr>
            ) : (
              visiblePartners.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4">
                    {p.logo_url && (
                        <div className="w-16 h-10 border flex items-center justify-center p-1 bg-white rounded overflow-hidden">
                            <img src={p.logo_url} alt={p.name} className="max-w-full max-h-full object-contain" />
                        </div>
                    )}
                  </td>
                  <td className="px-6 py-4 font-medium text-slate-800">{p.name}</td>
                  <td className="px-6 py-4 text-blue-600 truncate max-w-[200px]">
                    <a href={p.link_url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      {p.link_url}
                    </a>
                  </td>
                  <td className="px-6 py-4">
                      {p.is_active === 1 ? (
                          <span className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs font-bold">Active</span>
                      ) : (
                          <span className="bg-slate-100 text-slate-700 px-2 py-1 rounded text-xs font-bold">Hidden</span>
                      )}
                  </td>
                  <td className="px-6 py-4 flex items-center gap-3">
                    <Link to={`/partners/${p.id}`} className="text-blue-600 hover:text-blue-800">
                      <Edit size={18} />
                    </Link>
                    <button onClick={() => deletePartner(p.id)} className="text-red-500 hover:text-red-700">
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>
        {!loading && partners.length > 0 && (
          <AdminPagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            label={`Showing ${(page - 1) * PAGE_SIZE + 1}-${Math.min(page * PAGE_SIZE, partners.length)} of ${partners.length} partners`}
          />
        )}
      </div>
    </div>
  );
}
