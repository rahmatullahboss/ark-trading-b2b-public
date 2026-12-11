import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { productMutationSchema } from '../../schemas/product';
import { productUrlSlug } from '../../lib/productSlug';
import { uploadCompressedImage, uploadRemoteImageAsJpeg } from '../utils/imageUpload';
import useUnsavedChangesWarning from '../hooks/useUnsavedChangesWarning';
import GroupModal from '../components/GroupModal';
import { moveImage, normalizeProductFormValues } from './productEditUtils';
import type { z } from 'zod';

type ProductFormInput = z.input<typeof productMutationSchema>;
type ProductFormOutput = z.output<typeof productMutationSchema>;

type EmailSubscriber = {
  id: string;
  email: string;
  name: string | null;
  country: string | null;
  locale: string;
};

function titleCaseToken(value?: string | null): string {
  return (value || '')
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function displayText(value: string | null | undefined): string {
  const cleaned = value?.trim();
  return cleaned ? cleaned : '—';
}

function isWebPImageUrl(value: string | undefined): boolean {
  return Boolean(value && /\.webp(?:$|[?#])/i.test(value));
}

function buildSeoTitle(input: { nameEn?: string; brand?: string; model?: string; categoryLabel?: string; year?: string }) {
  const directName = input.nameEn?.trim();
  if (directName) return `${directName} | Ark Trading`;
  const parts = [input.year, input.brand, input.model, input.categoryLabel].filter((part) => part && part.trim());
  return `${parts.join(' ') || 'Used Machinery'} for Sale | Ark Trading`;
}

export default function ProductEdit() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(isEdit);
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [groups, setGroups] = useState<{id: string, name: string}[]>([]);
  const [subscribers, setSubscribers] = useState<EmailSubscriber[]>([]);
  const [categories, setCategories] = useState<Array<{ slug: string; labelEn: string; labelJa: string; isActive: boolean }>>([]);

  const { register, handleSubmit, reset, setValue, watch, formState: { errors, isSubmitting, isDirty } } = useForm<ProductFormInput, undefined, ProductFormOutput>({
    resolver: zodResolver(productMutationSchema),
    defaultValues: {
      status: 'in_stock',
      is_featured: false,
      category: 'excavator',
      images: [],
      yard_id: 'nagoya',
      ref_number: '',
      seo_meta_title: '',
      seo_meta_description: '',
      features: '',
      notify_subscribers: false,
      notify_type: 'all',
      notify_subscribers_list: []
    } satisfies Partial<ProductFormInput>
  });

  useUnsavedChangesWarning(isDirty && !isSubmitting);

  const notifySubscribers = watch('notify_subscribers') as boolean | undefined;
  const notifyType = watch('notify_type') as 'all' | 'group' | 'subscribers' | undefined;
  const notifySubscribersList = watch('notify_subscribers_list') as string[] | undefined;
  const selectedCategory = watch('category') as string | undefined;
  const watchedNameEn = watch('name_en') as string | undefined;
  const watchedBrand = watch('brand') as string | undefined;
  const watchedModel = watch('model') as string | undefined;
  const watchedYear = watch('year') as string | undefined;
  const watchedRefNumber = watch('ref_number') as string | undefined;
  const selectedCategoryRecord = categories.find((category) => category.slug === selectedCategory);
  const categoryLabel = selectedCategoryRecord?.labelEn || titleCaseToken(selectedCategory);

  const autoSeoTitle = useMemo(() => buildSeoTitle({
    nameEn: watchedNameEn,
    brand: watchedBrand,
    model: watchedModel,
    categoryLabel,
    year: watchedYear,
  }), [watchedNameEn, watchedBrand, watchedModel, categoryLabel, watchedYear]);

  const previewSlug = useMemo(() => productUrlSlug({
    id: id || '00000000-0000-0000-0000-000000000000',
    category: selectedCategory || 'excavator',
    model: watchedModel || '',
    refNumber: watchedRefNumber || 'auto-ref',
  }), [id, selectedCategory, watchedModel, watchedRefNumber]);

  useEffect(() => {
    setValue('seo_meta_title', autoSeoTitle, { shouldDirty: false, shouldValidate: false });
  }, [autoSeoTitle, setValue]);

  const predefinedYards = [
    { id: 'yokohama', name: 'Yokohama Yard' },
    { id: 'nagoya', name: 'Nagoya Yard' },
    { id: 'hakata', name: 'Hakata Yard' },
    { id: 'osaka', name: 'Osaka Yard' },
    { id: 'tomakomai', name: 'Tomakomai Yard' }
  ];

  const fetchGroups = () => {
    fetch('/api/marketing/admin/groups').then(res => res.json()).then((data: any) => {
      if (data.data) setGroups(data.data);
    }).catch(() => {});
  };

  const fetchSubscribers = () => {
    fetch('/api/subscribers/admin/all?status=active')
      .then((res) => res.json())
      .then((data: unknown) => {
        const payload = data as { data?: EmailSubscriber[] };
        if (payload.data) setSubscribers(payload.data);
      })
      .catch(() => {});
  };

  const fetchCategories = () => {
    fetch('/api/categories/admin/all')
      .then((res) => res.json())
      .then((data: unknown) => {
        const payload = data as { data?: Array<{ slug: string; labelEn: string; labelJa: string; isActive: boolean }> };
        if (payload.data) {
          setCategories(payload.data);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (isEdit) {
      fetch(`/api/products/${id}`)
        .then((res) => res.json())
        .then((data: unknown) => {
          const payload = data as { data?: Parameters<typeof normalizeProductFormValues>[0] };
          if (payload.data) {
            const normalizedValues = normalizeProductFormValues(payload.data);
            reset(normalizedValues);
            setImages(normalizedValues.images ?? []);
          }
        })
        .finally(() => setLoading(false));
    }

    fetchGroups();
    fetchSubscribers();
    fetchCategories();
  }, [id, reset, setValue]);

  useEffect(() => {
    if (isEdit || categories.length === 0) return;
    const currentCategory = categories.find((category) => category.slug === selectedCategory);
    if (currentCategory?.isActive) return;
    const firstActiveCategory = categories.find((category) => category.isActive);
    if (firstActiveCategory) {
      setValue('category', firstActiveCategory.slug, { shouldDirty: false, shouldValidate: true });
    }
  }, [categories, isEdit, selectedCategory, setValue]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setUploading(true);
    const availableSlots = 10 - images.length;
    if (availableSlots <= 0) {
      toast.error('You can only have up to 10 images');
      e.target.value = '';
      setUploading(false);
      return;
    }
    const filesToUpload = Array.from(e.target.files).slice(0, availableSlots);
    if (e.target.files.length > availableSlots) toast.warning(`Only ${availableSlots} images were added to respect the 10 image limit.`);
    const uploadedUrls: string[] = [];
    for (const file of filesToUpload) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`${file.name} is too large (max 10MB)`);
        continue;
      }
      try {
        const uploaded = await uploadCompressedImage(file, 0.82, 1600, 'jpeg');
        uploadedUrls.push(uploaded.url);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'File upload failed');
      }
    }
    if (uploadedUrls.length > 0) {
      const nextImages = [...images, ...uploadedUrls];
      setImages(nextImages);
      setValue('images', nextImages, { shouldDirty: true });
    }
    e.target.value = '';
    setUploading(false);
  };

  const removeImage = async (index: number) => {
    const updated = images.filter((_, i) => i !== index);
    setImages(updated);
    setValue('images', updated, { shouldDirty: true });
  };

  const reorderImages = (fromIndex: number, toIndex: number) => {
    const reorderedImages = moveImage(images, fromIndex, toIndex);
    if (reorderedImages === images) return;
    setImages(reorderedImages);
    setValue('images', reorderedImages, { shouldDirty: true });
  };

  const onSubmit = async (data: ProductFormOutput) => {
    try {
      let submitImages = [...(data.images ?? [])];

      if (data.notify_subscribers && isWebPImageUrl(submitImages[0])) {
        const converted = await uploadRemoteImageAsJpeg(submitImages[0]);
        submitImages = [converted.url, ...submitImages.slice(1)];
        setImages(submitImages);
        setValue('images', submitImages, { shouldDirty: true });
      }

      const url = isEdit ? `/api/products/${id}` : '/api/products';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, images: submitImages, seo_meta_title: autoSeoTitle }),
      });
      if (res.ok) {
        toast.success(`Product ${isEdit ? 'updated' : 'created'}`);
        navigate('/products');
      } else {
        const errorData: any = await res.json();
        toast.error(errorData.error || 'Failed to save product');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Network error');
    }
  };

  const onInvalid = (formErrors: FieldErrors<ProductFormInput>) => {
    const imageError = Array.isArray(formErrors.images) ? formErrors.images.find((item) => item?.message)?.message : undefined;
    const firstError = formErrors.name_en?.message || formErrors.name_ja?.message || formErrors.notify_group_id?.message || imageError || (typeof formErrors.images?.message === 'string' ? formErrors.images.message : undefined) || 'Please fix the highlighted fields before saving.';
    toast.error(firstError);
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-6 bg-white p-4 md:p-8 rounded-xl shadow-sm border border-slate-200">
      <div className="flex justify-between items-center border-b pb-4">
        <h2 className="text-2xl font-bold text-slate-800">{isEdit ? 'Edit Product' : 'Add New Product'}</h2>
        <button onClick={() => navigate('/products')} className="text-slate-500 hover:text-slate-800">Cancel</button>
      </div>

      <form noValidate onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-slate-700">Ref Number (Optional)</label>
            <input type="text" {...register('ref_number')} placeholder="Auto-generated if empty" className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Name (English)</label>
            <input type="text" {...register('name_en')} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" />
            {errors.name_en && <span className="text-red-500 text-sm">{errors.name_en.message}</span>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Name (Japanese)</label>
            <input type="text" {...register('name_ja')} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" />
            {errors.name_ja && <span className="text-red-500 text-sm">{errors.name_ja.message}</span>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">SEO Meta Title (Auto-generated)</label>
            <input type="text" {...register('seo_meta_title')} value={autoSeoTitle} readOnly className="mt-1 block w-full px-3 py-2 border border-slate-300 bg-slate-50 text-slate-600 rounded-md" />
          </div>
          <div className="md:col-span-2 -mt-3">
            <p className="text-sm text-slate-500">Enter at least one product name in English or Japanese.</p>
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700">SEO Meta Description</label>
            <textarea rows={3} {...register('seo_meta_description')} placeholder="Short search result description for this inventory item." className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Category</label>
            <select {...register('category')} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md">
              {categories.length === 0 ? <option value="others">Others</option> : categories.map((c) => {
                const isDisabledInactive = !c.isActive && c.slug !== selectedCategory;
                return <option key={c.slug} value={c.slug} disabled={isDisabledInactive}>{c.labelEn}{!c.isActive ? ' (Inactive)' : ''}</option>;
              })}
            </select>
            {categories.length === 0 && <p className="text-xs text-slate-500 mt-1">Manage categories in the <a href="/admin/categories" className="text-amber-600 underline">Categories</a> page.</p>}
            {selectedCategoryRecord && !selectedCategoryRecord.isActive && <p className="text-xs text-amber-600 mt-1">This product is currently assigned to an inactive category. Keep it only if this product should stay hidden from public category filters.</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Brand</label>
            <input type="text" {...register('brand')} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" />
            {errors.brand && <span className="text-red-500 text-sm">{errors.brand.message}</span>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Model</label>
            <input type="text" {...register('model')} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" />
            {errors.model && <span className="text-red-500 text-sm">{errors.model.message}</span>}
          </div>
          <div><label className="block text-sm font-medium text-slate-700">Year</label><input type="text" {...register('year')} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" /></div>
          <div><label className="block text-sm font-medium text-slate-700">Condition</label><input type="text" {...register('condition')} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" /></div>
          <div><label className="block text-sm font-medium text-slate-700">Serial Number</label><input type="text" {...register('serial_number')} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" /></div>
          <div><label className="block text-sm font-medium text-slate-700">Operating Hours</label><input type="text" {...register('operating_hours')} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" /></div>
          <div><label className="block text-sm font-medium text-slate-700">Mileage (km)</label><input type="text" {...register('mileage')} placeholder="e.g. 125,000 km" className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" /></div>
          <div><label className="block text-sm font-medium text-slate-700">Weight</label><input type="text" {...register('weight')} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" /></div>
          <div><label className="block text-sm font-medium text-slate-700">Price</label><input type="text" {...register('price')} placeholder="e.g. Ask for Price" className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" /></div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700">Features</label>
            <textarea rows={4} {...register('features')} placeholder="One feature per line, e.g. Low hours, Good undercarriage, Ready for export" className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700">Yard Location</label>
            <div className="flex flex-col md:flex-row gap-4 mt-1">
              <select {...register('yard_id')} className="flex-1 block px-3 py-2 border border-slate-300 rounded-md">
                <option value="">Select Yard</option>
                {predefinedYards.map(yard => <option key={yard.id} value={yard.id}>{yard.name}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="flex gap-4 border-t pt-4">
          <label className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-700">Status</span>
            <select {...register('status')} className="ml-2 block w-full px-3 py-1.5 border border-slate-300 rounded-md text-sm">
              <option value="in_stock">In Stock</option>
              <option value="sold_out">Sold Out</option>
              <option value="new">New</option>
              <option value="coming_soon">Coming Soon</option>
            </select>
          </label>
          <label className="flex items-center gap-2"><input type="checkbox" {...register('is_featured')} /> <span className="text-slate-700">Featured</span></label>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <p className="font-semibold text-slate-800">Inventory URL Preview</p>
          <p className="mt-1 break-all font-mono text-xs text-slate-600">/en/inventory/{previewSlug}/</p>
          <p className="mt-1 text-xs text-slate-500">Auto format: category-model-ref number. If Ref Number is empty, it will be generated after save.</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4">
          <label className="flex items-start gap-3">
            <input type="checkbox" {...register('notify_subscribers')} className="mt-1" />
            <span className="flex-1"><span className="block font-semibold text-slate-800">Send update email</span><span className="mt-1 block text-sm text-slate-600">If checked, an email will be sent after the save completes.</span></span>
          </label>
          {notifySubscribers && (
            <div className="mt-4 ml-7 flex flex-col gap-3 border-t border-amber-200/50 pt-4">
              <label className="flex items-center gap-2"><input type="radio" value="all" {...register('notify_type')} /><span className="text-sm font-medium text-slate-700">All active subscribers</span></label>
              <label className="flex items-center gap-2"><input type="radio" value="group" {...register('notify_type')} /><span className="text-sm font-medium text-slate-700">Specific group</span></label>
              {notifyType === 'group' && (
                <div className="ml-6 mt-2 flex flex-col sm:flex-row sm:items-center gap-3">
                  <select {...register('notify_group_id')} className="block w-full sm:max-w-sm px-3 py-2 border border-slate-300 rounded-md text-sm">
                    <option value="">Select a group...</option>
                    {groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
                  </select>
                  <button type="button" onClick={() => setIsGroupModalOpen(true)} className="inline-flex items-center justify-center gap-1 px-3 py-2 border border-amber-300 bg-white text-amber-700 text-sm font-medium rounded-md hover:bg-amber-50 shrink-0 w-full sm:w-auto">+ Create Group</button>
                </div>
              )}
              <label className="flex items-center gap-2"><input type="radio" value="subscribers" {...register('notify_type')} /><span className="text-sm font-medium text-slate-700">Specific subscribers</span></label>
              {notifyType === 'subscribers' && (
                <div className="ml-6 mt-2">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm text-slate-500">Select individual subscribers</p>
                    <button type="button" onClick={() => {
                      const currentList = notifySubscribersList || [];
                      if (currentList.length === subscribers.length) setValue('notify_subscribers_list', [], { shouldValidate: true, shouldDirty: true });
                      else setValue('notify_subscribers_list', subscribers.map(s => s.email), { shouldValidate: true, shouldDirty: true });
                    }} className="text-sm font-medium text-amber-600 hover:text-amber-700">{(notifySubscribersList || []).length === subscribers.length && subscribers.length > 0 ? 'Deselect All' : 'Select All'}</button>
                  </div>
                  <div className="max-h-[250px] overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-inner">
                    <div className="sticky top-0 z-10 grid min-w-[720px] grid-cols-[minmax(280px,1.4fr)_minmax(160px,1fr)_minmax(150px,0.8fr)] gap-4 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <span>Email</span>
                      <span>Name</span>
                      <span>Country</span>
                    </div>
                    {subscribers.map((sub) => (
                      <label key={sub.id} className="grid min-w-[720px] cursor-pointer grid-cols-[minmax(280px,1.4fr)_minmax(160px,1fr)_minmax(150px,0.8fr)] items-center gap-4 border-b border-slate-100 px-3 py-3 hover:bg-slate-50 last:border-0">
                        <span className="flex min-w-0 items-center gap-3">
                          <input type="checkbox" value={sub.email} {...register('notify_subscribers_list')} className="rounded border-slate-300 text-amber-600 focus:ring-amber-500" />
                          <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-900">{sub.email}</span><span className="text-xs text-slate-500">Locale: {sub.locale.toUpperCase()}</span></span>
                        </span>
                        <span className="truncate text-sm text-slate-700">{displayText(sub.name)}</span>
                        <span className="truncate text-sm text-slate-700">{displayText(sub.country)}</span>
                      </label>
                    ))}
                    {subscribers.length === 0 && <div className="p-4 text-center text-sm text-slate-500">No subscribers found.</div>}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t pt-6">
          <h3 className="text-lg font-medium text-slate-800 mb-4">Product Images</h3>
          <div className="flex flex-wrap gap-4 mb-4">
            {images.map((url, i) => (
              <div key={url} className="w-24">
                <div className="relative h-24 w-24 overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <img src={url} alt={`Preview ${i + 1}`} className="h-full w-full object-cover" />
                  <div className="absolute bottom-1 left-1 rounded bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">{i + 1}</div>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1">
                  <button type="button" onClick={() => reorderImages(i, i - 1)} disabled={i === 0} className="rounded border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40" aria-label={`Move image ${i + 1} earlier`}>Up</button>
                  <button type="button" onClick={() => reorderImages(i, i + 1)} disabled={i === images.length - 1} className="rounded border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40" aria-label={`Move image ${i + 1} later`}>Down</button>
                  <button type="button" onClick={() => removeImage(i)} className="col-span-2 rounded border border-red-200 bg-red-50 px-2 py-1 text-[10px] font-semibold text-red-600" aria-label={`Remove image ${i + 1}`}>Remove</button>
                </div>
              </div>
            ))}
            <label className="w-24 h-24 flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-amber-500 hover:text-amber-600 bg-slate-50 transition-colors">
              <span className="text-2xl mb-1 text-slate-400">+</span>
              <span className="text-slate-500 text-xs text-center font-medium">{uploading ? 'Uploading...' : 'Add Images'}</span>
              <input type="file" multiple accept="image/*" onChange={handleFileUpload} className="hidden" disabled={uploading} />
            </label>
          </div>
          <p className="text-sm text-slate-500">Upload up to 10 images (max 10MB each). Use ↑ and ↓ to set the order. The first image becomes the thumbnail.</p>
          {errors.images && <p className="mt-2 text-sm text-red-500">{typeof errors.images.message === 'string' ? errors.images.message : 'One or more images are invalid.'}</p>}
        </div>

        <div className="flex justify-end pt-6 border-t">
          <button disabled={isSubmitting || uploading} type="submit" className="bg-amber-600 hover:bg-amber-700 text-white px-6 py-2 rounded-lg font-medium disabled:opacity-70">{isSubmitting ? 'Saving...' : uploading ? 'Uploading images...' : 'Save Product'}</button>
        </div>
      </form>

      {isGroupModalOpen && <GroupModal editGroup={null} onClose={() => setIsGroupModalOpen(false)} onSaved={fetchGroups} />}
    </div>
  );
}
