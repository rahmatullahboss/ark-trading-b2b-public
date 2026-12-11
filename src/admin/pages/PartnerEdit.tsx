import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { uploadCompressedImage } from '../utils/imageUpload';

export default function PartnerEdit() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(isEdit);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const { register, handleSubmit, reset, setValue, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      name: '',
      link_url: '',
      sort_order: 0,
      is_active: true,
      logo_url: ''
    }
  });

  useEffect(() => {
    if (isEdit) {
      fetch(`/api/partners/${id}`)
        .then(res => res.json())
        .then((data: any) => {
          if (data.data) {
             const partner = data.data;
             // SQLite integers to booleans mapping for form
             partner.is_active = partner.is_active === 1;
             reset(partner);
             setLogoUrl(partner.logo_url);
          }
        })
        .finally(() => setLoading(false));
    }
  }, [id, reset]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const file = e.target.files[0];

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Logo must be under 5MB');
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadCompressedImage(file); // uses existing utility
      setLogoUrl(uploaded.url);
      setValue('logo_url', uploaded.url);
      toast.success('Logo uploaded');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Logo upload failed');
    } finally {
      setUploading(false);
    }
  };

  const removeImage = async () => {
    if (logoUrl) {
      const filename = logoUrl.split('/').pop();
      if (filename) {
        try {
          await fetch(`/api/upload/${filename}`, { method: 'DELETE' });
        } catch { } // Optional best effort cleanup
      }
    }
    setLogoUrl(null);
    setValue('logo_url', '');
  };

  const onSubmit = async (data: any) => {
    if (!data.logo_url) {
        toast.error('Logo image is required');
        return;
    }

    try {
      // Ensure specific types
      data.sort_order = parseInt(data.sort_order) || 0;
      data.is_active = !!data.is_active;

      const url = isEdit ? `/api/partners/${id}` : '/api/partners';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (res.ok) {
        toast.success(`Partner ${isEdit ? 'updated' : 'created'}`);
        navigate('/partners');
      } else {
        const errorData: any = await res.json();
        toast.error(errorData.error || errorData.message || 'Failed to save partner');
      }
    } catch (e) {
      toast.error('Network error');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading...</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-6 bg-white p-4 md:p-8 rounded-xl shadow-sm border border-slate-200">
      <div className="flex justify-between items-center border-b pb-4">
        <h2 className="text-2xl font-bold text-slate-800">{isEdit ? 'Edit Partner' : 'Add New Partner'}</h2>
        <button onClick={() => navigate('/partners')} className="text-slate-500 hover:text-slate-800">Cancel</button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Partner Name *</label>
            <input 
              type="text" 
              {...register('name', { required: 'Name is required' })} 
              placeholder="e.g. Aucnet, USS, Assetline"
              className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500" 
            />
            {errors.name && <span className="text-red-500 text-sm">{(errors.name as any)?.message}</span>}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Destination URL *</label>
            <input 
              type="url" 
              {...register('link_url', { required: 'Target URL is required' })} 
              placeholder="https://www.example.com"
              className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500" 
            />
            {errors.link_url && <span className="text-red-500 text-sm">{(errors.link_url as any)?.message}</span>}
          </div>

          <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Sort Order</label>
                <input 
                  type="number" 
                  {...register('sort_order')} 
                  className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500" 
                />
              </div>
          </div>
          
          <div className="pt-2">
            <label className="flex items-center gap-2">
              <input type="checkbox" {...register('is_active')} className="w-4 h-4 text-amber-600 border-gray-300 rounded focus:ring-amber-500" /> 
              <span className="text-slate-700 font-medium">Active (Visible on Website)</span>
            </label>
          </div>
        </div>

        {/* Logo Upload Section */}
        <div className="border-t pt-6 mt-6">
          <h3 className="text-lg font-medium text-slate-800 mb-4 block">Partner Logo *</h3>
          <div className="flex flex-wrap gap-4 mb-4 items-center">
            {logoUrl && (
              <div className="relative w-40 h-24 bg-white rounded-lg overflow-hidden border border-slate-200 group flex items-center justify-center p-2">
                <img src={logoUrl} alt="Logo Preview" className="max-w-full max-h-full object-contain" />
                <button
                  type="button"
                  onClick={removeImage}
                  className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  &times;
                </button>
              </div>
            )}

            {!logoUrl && (
                 <label className="w-40 h-24 flex items-center justify-center border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-amber-500 bg-slate-50 transition-colors">
                 <span className="text-slate-500 text-sm text-center">
                   {uploading ? 'Uploading...' : 'Upload Logo'}
                 </span>
                 <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" disabled={uploading} />
               </label>
            )}
           
          </div>
          <p className="text-sm text-slate-500">Transparent PNG recommended. Standardized sizes will be used on the frontend.</p>
        </div>

        <div className="flex justify-end pt-6 border-t">
          <button disabled={isSubmitting || uploading} type="submit" className="bg-amber-600 hover:bg-amber-700 text-white px-6 py-2 rounded-lg font-medium shadow-sm">
            {isSubmitting ? 'Saving...' : 'Save Partner'}
          </button>
        </div>
      </form>
    </div>
  );
}
