import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { uploadCompressedImage } from '../utils/imageUpload';
import TipTapEditor from '../components/TipTapEditor';
import useUnsavedChangesWarning from '../hooks/useUnsavedChangesWarning';
import MediaLibrarySelector from '../components/MediaLibrarySelector';

type BlogForm = {
  slug: string;
  title_en: string;
  title_ja: string;
  content_en: string;
  content_ja: string;
  status: 'draft' | 'published';
  thumbnail?: string;
  notify_subscribers?: boolean;
};

export default function BlogEdit() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(isEdit);
  const [thumbnail, setThumbnail] = useState<string | null>(null);
  const [isMediaModalOpen, setIsMediaModalOpen] = useState(false);

  const { control, register, handleSubmit, reset, setValue, watch, formState: { errors, isSubmitting, isDirty } } = useForm<BlogForm>({
    defaultValues: { status: 'published', notify_subscribers: false }
  });
  
  useUnsavedChangesWarning(isDirty && !isSubmitting);
  const status = watch('status');

  useEffect(() => {
    if (isEdit) {
      fetch(`/api/blog/admin/${id}`)
        .then(res => {
          if (!res.ok) throw new Error('Not found');
          return res.json();
        })
        .then((data: any) => {
          const post = data.data;
          if (post) {
            reset(post);
            if (post.thumbnail) {
              setThumbnail(post.thumbnail);
              setValue('thumbnail', post.thumbnail);
            }
          } else {
            toast.error('Post not found');
            navigate('/blog');
          }
        })
        .catch(() => {
          toast.error('Post not found');
          navigate('/blog');
        })
        .finally(() => setLoading(false));
    }
  }, [id, reset, setValue, navigate]);

  const handleMediaSelect = (urls: string[]) => {
    if (urls.length > 0) {
      setThumbnail(urls[0]);
      setValue('thumbnail', urls[0], { shouldDirty: true });
    }
  };

  const removeThumbnail = () => {
    setThumbnail(null);
    setValue('thumbnail', '', { shouldDirty: true });
  };

  const uploadEditorImage = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('Image is too large (max 10MB)');
    }

    const uploaded = await uploadCompressedImage(file);
    toast.success('Image uploaded');
    return uploaded.url;
  };

  const onSubmit = async (data: BlogForm) => {
    try {
      const url = isEdit ? `/api/blog/${id}` : '/api/blog';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (res.ok) {
        toast.success(
          isEdit
            ? `Post ${data.status === 'published' ? 'updated' : 'saved as draft'}`
            : `Post ${data.status === 'published' ? 'published' : 'saved as draft'}`
        );
        navigate('/blog');
      } else {
        const errorData: any = await res.json();
        toast.error(errorData.error || errorData.message || 'Failed to save post');
      }
    } catch (e) {
      toast.error('Network error');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading...</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6 bg-white p-4 md:p-8 rounded-xl shadow-sm border border-slate-200">
      <div className="flex justify-between items-center border-b pb-4">
        <h2 className="text-2xl font-bold text-slate-800">{isEdit ? 'Edit News' : 'Add News'}</h2>
        <button onClick={() => navigate('/blog')} className="text-slate-500 hover:text-slate-800">Cancel</button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700">URL Slug *</label>
            <input 
              type="text" 
              {...register('slug', { required: true, pattern: /^[a-z0-9-]+$/ })} 
              placeholder="e.g. new-machinery-arrived" 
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

          <div className="md:col-span-2 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Content (English) *</label>
              <Controller
                name="content_en"
                control={control}
                rules={{ required: true }}
                render={({ field }) => (
                  <TipTapEditor
                    label=""
                    content={field.value || ''}
                    onChange={field.onChange}
                    placeholder="Write your article in English"
                    onRequestImageUpload={uploadEditorImage}
                    helpText="This editor saves clean HTML for the public blog pages. Images are compressed and uploaded to R2 before insertion."
                  />
                )}
              />
              {errors.content_en && <span className="text-red-500 text-sm">English content is required</span>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Content (Japanese) *</label>
              <Controller
                name="content_ja"
                control={control}
                rules={{ required: true }}
                render={({ field }) => (
                  <TipTapEditor
                    label=""
                    content={field.value || ''}
                    onChange={field.onChange}
                    placeholder="日本語の記事を書いてください"
                    onRequestImageUpload={uploadEditorImage}
                    helpText="This editor saves clean HTML for the public blog pages. Images are compressed and uploaded to R2 before insertion."
                  />
                )}
              />
              {errors.content_ja && <span className="text-red-500 text-sm">Japanese content is required</span>}
            </div>
          </div>
        </div>

        <div className="border-t pt-6">
          <h3 className="text-lg font-medium text-slate-800 mb-4">Post Settings</h3>
          
          <div className="flex items-center gap-6 mb-8">
            <div className="flex-1">
              <label className="block text-sm font-medium text-slate-700 mb-1">Visibility Status</label>
              <select {...register('status')} className="w-full max-w-xs px-3 py-2 border border-slate-300 rounded-md bg-white">
                <option value="draft">Draft (Hidden)</option>
                <option value="published">Published (Public)</option>
              </select>
            </div>
          </div>

          <div className="mb-8 rounded-xl border border-amber-200 bg-amber-50 px-4 py-4">
            <label className="flex items-start gap-3">
              <input type="checkbox" {...register('notify_subscribers')} className="mt-1" />
              <span>
                <span className="block font-semibold text-slate-800">Send this update to subscribers</span>
                <span className="mt-1 block text-sm text-slate-600">
                  If checked, active subscribers will receive this post by email after it is saved.
                </span>
              </span>
            </label>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-700 mb-2">Thumbnail Image</label>
            {thumbnail ? (
              <div className="relative w-64 h-40 rounded-lg overflow-hidden border border-slate-200 group">
                <img src={thumbnail} alt="Preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={removeThumbnail}
                  className="absolute inset-0 bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  Remove Image
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsMediaModalOpen(true)}
                className="w-64 h-40 flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-amber-500 hover:text-amber-600 bg-slate-50 transition-colors"
              >
                <span className="text-2xl mb-2 text-slate-400">+</span>
                <span className="text-slate-500 font-medium">Select Thumbnail (16:9)</span>
              </button>
            )}
          </div>
        </div>

        <MediaLibrarySelector 
          isOpen={isMediaModalOpen}
          onClose={() => setIsMediaModalOpen(false)}
          onSelect={handleMediaSelect}
          multiple={false}
        />

        <div className="flex justify-end pt-6 border-t">
          <button disabled={isSubmitting} type="submit" className="bg-amber-600 hover:bg-amber-700 text-white px-8 py-2.5 rounded-lg font-medium">
            {isSubmitting
              ? 'Saving...'
              : isEdit
                ? status === 'published'
                  ? 'Update Published Post'
                  : 'Save Draft'
                : status === 'published'
                  ? 'Publish Post'
                  : 'Save Draft'}
          </button>
        </div>
      </form>
    </div>
  );
}
