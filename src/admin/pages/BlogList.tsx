import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Edit, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import AdminPagination from '../components/AdminPagination';
import ConfirmModal from '../components/ConfirmModal';
import { formatSiteDate } from '../../lib/datetime';

const PAGE_SIZE = 10;

export default function BlogList() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  
  // Confirm modal state
  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    action: () => void;
    variant: 'danger' | 'warning' | 'info';
    confirmText?: string;
  }>({
    isOpen: false,
    title: '',
    message: '',
    action: () => {},
    variant: 'danger'
  });

  const fetchPosts = async () => {
    try {
      const res = await fetch('/api/blog/admin/all');
      const data = (await res.json()) as { data?: any[] };
      setPosts(data.data || []);
      setPage(1);
    } catch (e) {
      toast.error('Failed to load blog posts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  const totalPages = Math.max(Math.ceil(posts.length / PAGE_SIZE), 1);
  const visiblePosts = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return posts.slice(start, start + PAGE_SIZE);
  }, [page, posts]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const deletePost = async (id: string) => {
    setConfirmConfig({
      isOpen: true,
      title: 'Delete Post',
      message: 'Are you sure you want to delete this post? This action cannot be undone.',
      variant: 'danger',
      confirmText: 'Delete',
      action: async () => {
        try {
          const res = await fetch(`/api/blog/${id}`, { method: 'DELETE' });
          if (res.ok) {
            toast.success('Post deleted');
            fetchPosts();
          } else {
            toast.error('Failed to delete');
          }
        } catch (e) {
          toast.error('Network error');
        }
      }
    });
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading posts...</div>;

  return (
    <div className="space-y-6">
      <ConfirmModal
        isOpen={confirmConfig.isOpen}
        title={confirmConfig.title}
        message={confirmConfig.message}
        variant={confirmConfig.variant}
        confirmText={confirmConfig.confirmText}
        onConfirm={confirmConfig.action}
        onCancel={() => setConfirmConfig({ ...confirmConfig, isOpen: false })}
      />
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800">Latest News</h2>
        <Link 
          to="/blog/new" 
          className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
        >
          <Plus size={20} /> Add News
        </Link>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-6 py-4 font-medium text-slate-600">Thumbnail</th>
              <th className="px-6 py-4 font-medium text-slate-600">Title (EN)</th>
              <th className="px-6 py-4 font-medium text-slate-600">Status</th>
              <th className="px-6 py-4 font-medium text-slate-600">Date</th>
              <th className="px-6 py-4 font-medium text-slate-600 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {posts.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                  No blog posts found.
                </td>
              </tr>
            ) : (
              visiblePosts.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    {p.thumbnail ? (
                      <img src={p.thumbnail} alt={p.title_en} className="w-16 h-12 object-cover rounded" />
                    ) : (
                      <div className="w-16 h-12 bg-slate-100 rounded flex items-center justify-center text-slate-400 text-xs text-center border">
                        No image
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-slate-800 font-medium">{p.title_en}</td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${
                        p.status === 'published' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                    {formatSiteDate(p.created_at, 'ja-JP', { month: 'numeric' })}
                  </td>
                  <td className="px-6 py-4 flex items-center justify-end gap-3 h-20">
                    <Link to={`/blog/${p.id}`} className="text-blue-600 hover:text-blue-800">
                      <Edit size={18} />
                    </Link>
                    <button onClick={() => deletePost(p.id)} className="text-red-500 hover:text-red-700">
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
          label={`Showing ${(page - 1) * PAGE_SIZE + 1}-${Math.min(page * PAGE_SIZE, posts.length)} of ${posts.length} news posts`}
        />
      </div>
    </div>
  );
}
