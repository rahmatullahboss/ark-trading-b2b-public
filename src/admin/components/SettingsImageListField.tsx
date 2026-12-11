import { useMemo, useRef, useState } from 'react';
import { ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';

import MediaLibrarySelector from './MediaLibrarySelector';
import { uploadCompressedImage } from '../utils/imageUpload';
import {
  appendImageUrls,
  parseImageList,
  removeImageAt,
  serializeImageList,
} from '../utils/settingsImageList';
import { deleteUploadByUrl } from '../utils/uploadCleanup';

type SettingsImageListFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

export default function SettingsImageListField({
  label,
  value,
  onChange,
}: SettingsImageListFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const images = useMemo(() => parseImageList(value), [value]);

  const updateImages = (nextUrls: string[]) => {
    onChange(serializeImageList(nextUrls));
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files?.length) return;

    setUploading(true);
    try {
      const uploadedUrls: string[] = [];

      for (const file of Array.from(event.target.files)) {
        if (file.size > 10 * 1024 * 1024) {
          toast.error(`${file.name} is too large (max 10MB)`);
          continue;
        }

        const uploaded = await uploadCompressedImage(file);
        uploadedUrls.push(uploaded.url);
      }

      if (uploadedUrls.length > 0) {
        updateImages(appendImageUrls(images, uploadedUrls));
        toast.success(`${uploadedUrls.length} image uploaded`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Image upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemove = async (index: number) => {
    const url = images[index];
    if (url) {
      try {
        await deleteUploadByUrl(url);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Failed to remove image from storage');
        return;
      }
    }

    updateImages(removeImageAt(images, index));
    toast.success('Image removed');
  };

  const handleLibrarySelect = (selectedUrls: string[]) => {
    updateImages(appendImageUrls(images, selectedUrls));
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
            multiple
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
            {uploading ? 'Uploading...' : 'Upload Images'}
          </button>
          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            <ImageIcon size={16} />
            Select Existing
          </button>
          <span className="text-xs text-slate-500">
            Upload করলে image compress হয়ে R2-তে save হবে।
          </span>
        </div>

        {images.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-500">
            No images selected
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {images.map((url, index) => (
              <div key={`${url}-${index}`} className="group relative overflow-hidden rounded-lg border border-slate-200 bg-white">
                <img src={url} alt={`Settings image ${index + 1}`} className="h-32 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => handleRemove(index)}
                  className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white opacity-0 transition-opacity group-hover:opacity-100"
                  aria-label={`Remove image ${index + 1}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <MediaLibrarySelector
        isOpen={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onSelect={handleLibrarySelect}
        multiple
      />
    </div>
  );
}
