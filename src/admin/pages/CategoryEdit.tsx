import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

interface FormValues {
  slug: string;
  label_en: string;
  label_ja: string;
  sort_order: number;
  is_active: boolean;
}

export default function CategoryEdit() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(isEdit);
  const [originalSlug, setOriginalSlug] = useState<string>('');

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: {
      slug: '',
      label_en: '',
      label_ja: '',
      sort_order: 100,
      is_active: true,
    },
  });

  // Auto-derive slug from English label for new categories.
  const labelEn = watch('label_en');
  useEffect(() => {
    if (isEdit) return;
    if (!labelEn) return;
    const derived = labelEn
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
    if (derived) setValue('slug', derived);
  }, [labelEn, isEdit, setValue]);

  useEffect(() => {
    if (isEdit && id) {
      fetch(`/api/categories/admin/${id}`)
        .then((res) => res.json() as Promise<{ data?: any }>)
        .then((data) => {
          if (data.data) {
            const c = data.data;
            setOriginalSlug(c.slug);
            reset({
              slug: c.slug,
              label_en: c.labelEn,
              label_ja: c.labelJa,
              sort_order: c.sortOrder ?? 100,
              is_active: !!c.isActive,
            });
          } else {
            toast.error('Category not found');
            navigate('/categories');
          }
        })
        .catch(() => toast.error('Failed to load category'))
        .finally(() => setLoading(false));
    }
  }, [id, isEdit, reset, navigate]);

  const onSubmit = async (values: FormValues) => {
    const payload = {
      // The slug is a stable product identifier. Lock it after creation so
      // existing products never become orphaned from their category.
      slug: isEdit ? originalSlug : values.slug.trim(),
      label_en: values.label_en.trim(),
      label_ja: values.label_ja.trim(),
      sort_order: Number.isFinite(values.sort_order) ? Number(values.sort_order) : 100,
      is_active: !!values.is_active,
    };

    if (!payload.slug) {
      toast.error('Slug is required');
      return;
    }
    if (!/^[a-z0-9_]+$/.test(payload.slug)) {
      toast.error('Slug can only contain lowercase letters, numbers, and underscores');
      return;
    }

    try {
      const url = isEdit ? `/api/categories/${id}` : '/api/categories';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        toast.success(`Category ${isEdit ? 'updated' : 'created'}`);
        navigate('/categories');
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error || 'Failed to save category');
      }
    } catch {
      toast.error('Network error');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading...</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-6 bg-white p-4 md:p-8 rounded-xl shadow-sm border border-slate-200">
      <div className="flex justify-between items-center border-b pb-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            {isEdit ? 'Edit Category' : 'Add New Category'}
          </h2>
          {isEdit && originalSlug && (
            <p className="text-xs text-slate-500 mt-1 font-mono">{originalSlug}</p>
          )}
        </div>
        <button
          onClick={() => navigate('/categories')}
          className="text-slate-500 hover:text-slate-800"
        >
          Cancel
        </button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                English Label *
              </label>
              <input
                type="text"
                {...register('label_en', { required: 'English label is required' })}
                placeholder="e.g. Excavator"
                className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500"
              />
              {errors.label_en && (
                <span className="text-red-500 text-sm">{errors.label_en.message}</span>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Japanese Label *
              </label>
              <input
                type="text"
                {...register('label_ja', { required: 'Japanese label is required' })}
                placeholder="例: 油圧ショベル"
                className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500"
              />
              {errors.label_ja && (
                <span className="text-red-500 text-sm">{errors.label_ja.message}</span>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Slug *
            </label>
            <input
              type="text"
              readOnly={isEdit}
              aria-readonly={isEdit}
              {...register('slug', {
                required: 'Slug is required',
                pattern: {
                  value: /^[a-z0-9_]+$/,
                  message:
                    'Slug can only contain lowercase letters, numbers, and underscores',
                },
              })}
              placeholder="e.g. mini_excavator"
              className={`mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm font-mono text-sm focus:ring-amber-500 focus:border-amber-500 ${isEdit ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''}`}
            />
            {errors.slug && (
              <span className="text-red-500 text-sm">{errors.slug.message}</span>
            )}
            <p className="text-xs text-slate-500 mt-1">
              {isEdit
                ? 'Stable identifier used by products. It is locked after creation to prevent orphan inventory data.'
                : 'Stable identifier used by products. It cannot be changed after creation.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">Sort Order</label>
              <input
                type="number"
                {...register('sort_order', { valueAsNumber: true })}
                className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500"
              />
              <p className="text-xs text-slate-500 mt-1">Lower = appears first.</p>
            </div>
          </div>

          <div className="pt-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                {...register('is_active')}
                className="w-4 h-4 text-amber-600 border-gray-300 rounded focus:ring-amber-500"
              />
              <span className="text-slate-700 font-medium">
                Active (visible on website)
              </span>
            </label>
          </div>
        </div>

        <div className="flex justify-end pt-6 border-t">
          <button
            disabled={isSubmitting}
            type="submit"
            className="bg-amber-600 hover:bg-amber-700 text-white px-6 py-2 rounded-lg font-medium shadow-sm disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : 'Save Category'}
          </button>
        </div>
      </form>
    </div>
  );
}
