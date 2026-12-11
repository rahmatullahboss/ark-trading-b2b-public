import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Edit, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import AdminPagination from '../components/AdminPagination';
import ConfirmModal from '../components/ConfirmModal';

const PAGE_SIZE = 12;

const statusLabels: Record<string, string> = {
  in_stock: 'In Stock',
  sold_out: 'Sold Out',
  new: 'New',
  coming_soon: 'Coming Soon',
};

export default function ProductList() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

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

  useEffect(() => {
    fetchProducts();
  }, [searchQuery, statusFilter]);

  const fetchProducts = async () => {
    try {
      const params = new URLSearchParams();
      params.append('limit', '500');
      if (searchQuery) params.append('search', searchQuery);
      if (statusFilter !== 'all') params.append('status', statusFilter);

      const res = await fetch(`/api/products?${params.toString()}`);
      const data = (await res.json()) as { data?: any[] };
      if (res.ok) {
        setProducts(data.data || []);
      }
    } catch {
      toast.error('Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const deleteProduct = async (id: string) => {
    setConfirmConfig({
      isOpen: true,
      title: 'Delete Product',
      message: 'Are you sure you want to delete this product? This action cannot be undone.',
      variant: 'danger',
      confirmText: 'Delete',
      action: async () => {
        try {
          const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
          if (res.ok) {
            toast.success('Product deleted');
            fetchProducts();
          } else {
            toast.error('Failed to delete');
          }
        } catch {
          toast.error('Network error');
        }
      }
    });
  };

  const totalPages = Math.max(Math.ceil(products.length / PAGE_SIZE), 1);
  const visibleProducts = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return products.slice(start, start + PAGE_SIZE);
  }, [page, products]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const handleBulkAction = async (action: 'delete' | 'update_status', status?: string) => {
    if (selectedIds.length === 0) return;

    if (action === 'delete') {
      setConfirmConfig({
        isOpen: true,
        title: 'Delete Products',
        message: `Permanently delete ${selectedIds.length} products?`,
        variant: 'danger',
        confirmText: 'Delete',
        action: executeBulkAction
      });
      return;
    }

    executeBulkAction();

    async function executeBulkAction() {
      try {
        const res = await fetch('/api/products/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: selectedIds, action, status }),
        });
        if (res.ok) {
          toast.success(`Successfully processed ${selectedIds.length} products`);
          setSelectedIds([]);
          fetchProducts();
        } else {
          toast.error('Bulk action failed');
        }
      } catch {
        toast.error('Network error during bulk action');
      }
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === visibleProducts.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleProducts.map(p => p.id));
    }
  };

  const toggleSelect = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(i => i !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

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
        <h2 className="text-2xl font-bold text-slate-800">Products</h2>
        <Link
          to="/products/new"
          className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
        >
          <Plus size={20} /> Add Product
        </Link>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <input
              type="text"
              placeholder="Search by name, model, ref..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 w-full sm:w-64"
            />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 w-full sm:w-auto"
            >
              <option value="all">All Status</option>
              <option value="in_stock">In Stock</option>
              <option value="sold_out">Sold Out</option>
              <option value="new">New</option>
              <option value="coming_soon">Coming Soon</option>
            </select>
          </div>
        </div>
        {selectedIds.length > 0 && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-sm font-medium text-amber-800">{selectedIds.length} selected</span>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => handleBulkAction('update_status', 'in_stock')} className="text-xs bg-emerald-600 text-white px-3 py-1.5 rounded hover:bg-emerald-700 whitespace-nowrap">Mark In Stock</button>
              <button onClick={() => handleBulkAction('update_status', 'coming_soon')} className="text-xs bg-amber-600 text-white px-3 py-1.5 rounded hover:bg-amber-700 whitespace-nowrap">Mark Coming Soon</button>
              <button onClick={() => handleBulkAction('update_status', 'sold_out')} className="text-xs bg-slate-600 text-white px-3 py-1.5 rounded hover:bg-slate-700 whitespace-nowrap">Mark Sold Out</button>
              <button onClick={() => handleBulkAction('delete')} className="text-xs bg-red-600 text-white px-3 py-1.5 rounded hover:bg-red-700 whitespace-nowrap">Delete</button>
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-6 py-4 w-10">
                <input
                  type="checkbox"
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                  checked={visibleProducts.length > 0 && selectedIds.length === visibleProducts.length}
                  onChange={toggleSelectAll}
                />
              </th>
              <th className="px-6 py-4 font-semibold">Name</th>
              <th className="px-6 py-4 font-semibold">Category</th>
              <th className="px-6 py-4 font-semibold">Status</th>
              <th className="px-6 py-4 font-semibold">Brand</th>
              <th className="px-6 py-4 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-500">Loading products...</td></tr>
            ) : products.length === 0 ? (
              <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-500">No products found. Add your first product.</td></tr>
            ) : (
              visibleProducts.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4">
                    <input
                      type="checkbox"
                      className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                      checked={selectedIds.includes(p.id)}
                      onChange={() => toggleSelect(p.id)}
                    />
                  </td>
                  <td className="px-6 py-4 font-medium text-slate-800">{p.name_en}</td>
                  <td className="px-6 py-4 text-slate-600 capitalize">{p.category.replace('_', ' ')}</td>
                  <td className="px-6 py-4 text-slate-600">{statusLabels[p.status] || p.status}</td>
                  <td className="px-6 py-4 text-slate-600">{p.brand}</td>
                  <td className="px-6 py-4 flex items-center gap-3">
                    <Link to={`/products/${p.id}`} className="text-blue-600 hover:text-blue-800">
                      <Edit size={18} />
                    </Link>
                    <button onClick={() => deleteProduct(p.id)} className="text-red-500 hover:text-red-700">
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>
        {!loading && products.length > 0 && (
          <AdminPagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            label={`Showing ${(page - 1) * PAGE_SIZE + 1}-${Math.min(page * PAGE_SIZE, products.length)} of ${products.length} products`}
          />
        )}
      </div>
    </div>
  );
}
