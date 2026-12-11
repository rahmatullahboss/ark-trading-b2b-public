import { useMemo, useRef, useState } from 'react';
import { ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';

import MediaLibrarySelector from './MediaLibrarySelector';
import { uploadCompressedImage } from '../utils/imageUpload';
import { deleteUploadByUrl } from '../utils/uploadCleanup';

type SettingsImageFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

export default function SettingsImageField({
  label,
  value,
  onChange,
}: SettingsImageFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const imageUrl = useMemo(() => value.trim(), [value]);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`${file.name} is too large (max 10MB)`);
        return;
      }

      const previousUrl = imageUrl;
      const uploaded = await uploadCompressedImage(file);
      onChange(uploaded.url);
      if (previousUrl && previousUrl !== uploaded.url) {
        await deleteUploadByUrl(previousUrl).catch(() => undefined);
      }
      toast.success('Image uploaded');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Image upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemove = async () => {
    if (!imageUrl) {
      onChange('');
      return;
    }

    try {
      await deleteUploadByUrl(imageUrl);
      onChange('');
      toast.success('Image removed');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to remove image from storage');
    }
  };

  return (
    <div className="block md:col-span-2">
      <span className="mb-2 block text-sm font-medium text-slate-700">{label}</span>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
          >
            {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
            {uploading ? 'Uploading...' : 'Upload Image'}
          </button>
          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            <ImageIcon size={16} />
            Select Existing
          </button>
          {imageUrl && (
            <button
              type="button"
              onClick={handleRemove}
              className="inline-flex items-center gap-2 rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
            >
              <Trash2 size={16} />
              Remove
            </button>
          )}
        </div>

        {imageUrl ? (
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <img src={imageUrl} alt={label} className="h-48 w-full object-cover" />
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-500">
            No image selected
          </div>
        )}
      </div>

      <MediaLibrarySelector
        isOpen={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onSelect={(selectedUrls) => onChange(selectedUrls[0] || '')}
        multiple={false}
      />
    </div>
  );
}
