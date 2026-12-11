import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Controller, useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { uploadCompressedImage } from '../utils/imageUpload';
import TipTapEditor from '../components/TipTapEditor';
import { gallerySchema } from '../../schemas/gallery';
import type { z } from 'zod';

type GalleryForm = z.input<typeof gallerySchema>;

export default function GalleryEdit() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(isEdit);
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const { control, register, handleSubmit, reset, setValue, watch, formState: { errors, isSubmitting } } = useForm<GalleryForm>({
    resolver: zodResolver(gallerySchema),
    defaultValues: { status: 'published', images: [], description_en: '', description_ja: '' }
  });
  const status = watch('status');

  useEffect(() => {
    if (isEdit) {
      fetch(`/api/gallery/admin/${id}`)
        .then(res => {
          if (!res.ok) throw new Error('Not found');
          return res.json();
        })
        .then((data: any) => {
          const album = data.data;
          if (album) {
            reset({
              ...album,
              description_en: album.description_en || '',
              description_ja: album.description_ja || '',
            });
            const urls = (album.images || []).map((img: any) => img.url || img);
            setImages(urls);
            setValue('images', urls, { shouldValidate: true });
          } else {
            toast.error('Gallery not found');
            navigate('/gallery');
          }
        })
        .catch(() => {
          toast.error('Gallery not found');
          navigate('/gallery');
        })
        .finally(() => setLoading(false));
    }
  }, [id, reset, setValue, navigate, isEdit]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setUploading(true);

    const newImages = [...images];

    for (let i = 0; i < e.target.files.length; i++) {
      const file = e.target.files[i];
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`${file.name} is too large (max 10MB)`);
        continue;
      }

      try {
        const uploaded = await uploadCompressedImage(file);
        newImages.push(uploaded.url);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'File upload failed');
      }
    }

    setImages(newImages);
    setValue('images', newImages, { shouldValidate: true });
    setUploading(false);
  };

  const removeImage = async (index: number) => {
    const url = images[index];
    const filename = url.split('/').pop();
    if (filename) {
      try {
        await fetch(`/api/upload/${filename}`, { method: 'DELETE' });
      } catch {}
    }

    const updated = images.filter((_, i) => i !== index);
    setImages(updated);
    setValue('images', updated, { shouldValidate: true });
  };

  const onSubmit = async (data: GalleryForm) => {
    try {
      const url = isEdit ? `/api/gallery/${id}` : '/api/gallery';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (res.ok) {
        toast.success(`Gallery ${isEdit ? 'updated' : 'created'}`);
        navigate('/gallery');
      } else {
        const errorData: any = await res.json();
        toast.error(errorData.error || errorData.message || 'Failed to save gallery');
      }
    } catch {
      toast.error('Network error');
    }
  };

  const onInvalid = (formErrors: FieldErrors<GalleryForm>) => {
    const imageError = Array.isArray(formErrors.images)
      ? formErrors.images.find((item) => item?.message)?.message
      : undefined;

    const firstError = formErrors.slug?.message
      || formErrors.title_en?.message
      || formErrors.title_ja?.message
      || imageError
      || (typeof formErrors.images?.message === 'string' ? formErrors.images.message : undefined)
      || 'Please fix the highlighted fields before saving.';

    toast.error(firstError);
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading...</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6 bg-white p-4 md:p-8 rounded-xl shadow-sm border border-slate-200">
      <div className="flex justify-between items-center border-b pb-4">
        <h2 className="text-2xl font-bold text-slate-800">{isEdit ? 'Edit Gallery' : 'Add Gallery'}</h2>
        <button onClick={() => navigate('/gallery')} className="text-slate-500 hover:text-slate-800">Cancel</button>
      </div>

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700">URL Slug *</label>
            <input
              type="text"
              {...register('slug', { required: true, pattern: /^[a-z0-9-]+$/ })}
              placeholder="e.g. company-event-2026"
              className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md bg-slate-50 font-mono text-sm"
            />
            {errors.slug && <span className="text-red-500 text-sm">Lowercase and hyphens only</span>}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Title (English) *</label>
            <input type="text" {...register('title_en', { required: true })} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Title (Japanese) *</label>
            <input type="text" {...register('title_ja', { required: true })} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md" />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Description (English)</label>
            <div className="mt-1">
              <Controller
                name="description_en"
                control={control}
                render={({ field }) => (
                  <TipTapEditor
                    content={field.value || ''}
                    onChange={field.onChange}
                    placeholder="Write the gallery description in English"
                  />
                )}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Description (Japanese)</label>
            <div className="mt-1">
              <Controller
                name="description_ja"
                control={control}
                render={({ field }) => (
                  <TipTapEditor
                    content={field.value || ''}
                    onChange={field.onChange}
                    placeholder="ギャラリーの説明を日本語で入力してください"
                  />
                )}
              />
            </div>
          </div>
        </div>

        <div className="flex gap-4 border-t pt-4">
          <label className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-700">Status</span>
            <select {...register('status')} className="ml-2 block w-full px-3 py-1.5 border border-slate-300 rounded-md text-sm">
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </label>
        </div>

        <div className="border-t pt-6">
          <h3 className="text-lg font-medium text-slate-800 mb-4">Gallery Images</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mb-4">
            {images.map((url, i) => (
              <div key={url + i} className="relative aspect-square rounded-lg overflow-hidden border border-slate-200 group">
                <img src={url} alt={`Gallery ${i + 1}`} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeImage(i)}
                  className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-7 h-7 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  &times;
                </button>
                {i === 0 && (
                  <div className="absolute bottom-2 left-2 bg-slate-900/80 text-white text-[10px] font-bold px-2 py-1 rounded">
                    Cover
                  </div>
                )}
              </div>
            ))}

            <label className="aspect-square flex items-center justify-center border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-amber-500 bg-slate-50 transition-colors">
              <span className="text-slate-500 text-sm text-center px-2">
                {uploading ? 'Uploading...' : 'Add Images'}
              </span>
              <input type="file" multiple accept="image/*" onChange={handleFileUpload} className="hidden" disabled={uploading} />
            </label>
          </div>
          <p className="text-sm text-slate-500">Upload at least 1 image. The first photo will be used as the cover.</p>
          {errors.images && (
            <p className="mt-2 text-sm text-red-500">
              {typeof errors.images.message === 'string'
                ? errors.images.message
                : 'One or more gallery images are invalid.'}
            </p>
          )}
        </div>

        <div className="flex justify-end pt-6 border-t">
          <button disabled={isSubmitting || uploading || images.length === 0} type="submit" className="bg-amber-600 hover:bg-amber-700 text-white px-6 py-2 rounded-lg font-medium">
            {isSubmitting ? 'Saving...' : isEdit ? (status === 'published' ? 'Update Gallery' : 'Save Draft') : (status === 'published' ? 'Create Gallery' : 'Save Draft')}
          </button>
        </div>
      </form>
    </div>
  );
}
