import { useState, useEffect, useRef } from 'react';
import { X, Upload, Check, ImageIcon, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { uploadCompressedImage } from '../utils/imageUpload';
import { formatSiteDate } from '../../lib/datetime';

type MediaFile = {
  key: string;
  url: string;
  size: number;
  uploadedAt: string;
};

type MediaLibraryProps = {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (urls: string[]) => void;
  multiple?: boolean;
};

type MediaLibraryResponse = {
  files?: MediaFile[];
  truncated?: boolean;
  cursor?: string;
  message?: string;
};

export default function MediaLibrarySelector({ isOpen, onClose, onSelect, multiple = false }: MediaLibraryProps) {
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedUrls, setSelectedUrls] = useState<Set<string>>(new Set());
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      loadFiles(true);
      setSelectedUrls(new Set());
    }
  }, [isOpen]);

  const loadFiles = async (reset = false) => {
    try {
      setLoading(true);
      const currentCursor = reset ? undefined : cursor;
      const url = new URL('/api/upload/admin/list', window.location.origin);
      if (currentCursor) {
        url.searchParams.set('cursor', currentCursor);
      }
      
      const res = await fetch(url.toString());
      const data = await res.json() as MediaLibraryResponse;
      
      if (!res.ok) throw new Error(data.message || 'Failed to load images');
      
      if (reset) {
        setFiles(data.files || []);
      } else {
        setFiles(prev => [...prev, ...(data.files || [])]);
      }
      
      setHasMore(Boolean(data.truncated));
      setCursor(data.cursor);
    } catch (e) {
      toast.error('Failed to load media library');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setUploading(true);

    const uploadedUrls: string[] = [];
    const newFiles: MediaFile[] = [];

    for (let i = 0; i < e.target.files.length; i++) {
      const file = e.target.files[i];

      if (file.size > 10 * 1024 * 1024) {
        toast.error(`${file.name} is too large (max 10MB)`);
        continue;
      }

      try {
        const uploaded = await uploadCompressedImage(file);
        uploadedUrls.push(uploaded.url);
        newFiles.push({
          key: uploaded.filename,
          url: uploaded.url,
          size: file.size,
          uploadedAt: new Date().toISOString()
        });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'File upload failed');
      }
    }

    if (uploadedUrls.length > 0) {
      // Prepend the new files to the list
      setFiles(prev => [...newFiles, ...prev]);
      
      // Select the newly uploaded files automatically
      const nextSelection = new Set(selectedUrls);
      if (!multiple) nextSelection.clear();
      uploadedUrls.forEach(url => nextSelection.add(url));
      setSelectedUrls(nextSelection);
      
      toast.success(`Successfully uploaded ${uploadedUrls.length} file(s)`);
    }

    setUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const toggleSelection = (url: string) => {
    const nextSelection = new Set(selectedUrls);
    if (nextSelection.has(url)) {
      nextSelection.delete(url);
    } else {
      if (!multiple) nextSelection.clear();
      nextSelection.add(url);
    }
    setSelectedUrls(nextSelection);
  };

  const handleConfirm = () => {
    onSelect(Array.from(selectedUrls));
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 md:p-6 backdrop-blur-sm">
      <div className="flex h-full max-h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/5">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Media Library</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {multiple ? 'Select one or more images for your content.' : 'Select an image for your content.'}
            </p>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col overflow-hidden bg-slate-50/50">
          {/* Action Bar */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white">
            <div className="flex items-center gap-3">
              <input 
                type="file" 
                ref={fileInputRef} 
                multiple={multiple} 
                accept="image/*" 
                onChange={handleFileUpload} 
                className="hidden" 
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 font-medium text-white transition hover:bg-amber-700 disabled:opacity-70"
              >
                {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                {uploading ? 'Uploading...' : 'Upload New'}
              </button>
            </div>
            {selectedUrls.size > 0 && (
              <span className="text-sm font-medium text-slate-600">
                {selectedUrls.size} selected
              </span>
            )}
          </div>

          {/* Grid Area */}
          <div className="flex-1 overflow-y-auto p-6">
            {loading && files.length === 0 ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
              </div>
            ) : files.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="rounded-full bg-slate-100 p-4">
                  <ImageIcon size={32} className="text-slate-400" />
                </div>
                <h3 className="mt-4 text-lg font-medium text-slate-800">No media found</h3>
                <p className="mt-1 text-sm text-slate-500">Upload your first image to get started.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {files.map((file) => {
                  const isSelected = selectedUrls.has(file.url);
                  return (
                    <div 
                      key={file.key}
                      onClick={() => toggleSelection(file.url)}
                      className={`group relative aspect-square cursor-pointer overflow-hidden rounded-xl border-2 transition-all ${
                        isSelected ? 'border-amber-500 ring-4 ring-amber-500/20' : 'border-transparent bg-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <img 
                        src={file.url} 
                        alt={file.key} 
                        className={`h-full w-full object-cover transition-transform duration-300 ${isSelected ? 'scale-105' : 'group-hover:scale-105'}`}
                        loading="lazy"
                      />
                      
                      {/* Check Overlay */}
                      <div className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full transition-all ${
                        isSelected ? 'scale-100 bg-amber-500 text-white' : 'scale-0 bg-white/80 text-transparent group-hover:scale-100'
                      }`}>
                        <Check size={14} className={isSelected ? 'block' : 'hidden'} />
                      </div>

                      {/* File details on hover */}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-8 opacity-0 transition-opacity group-hover:opacity-100">
                        <p className="truncate text-xs font-medium text-white" title={file.key}>{file.key}</p>
                        <p className="mt-0.5 text-[10px] text-white/80">{Math.round(file.size / 1024)} KB &bull; {formatSiteDate(file.uploadedAt, 'en-US')}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            
            {hasMore && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => loadFiles()}
                  disabled={loading}
                  className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-70"
                >
                  {loading ? 'Loading...' : 'Load More'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4 bg-white">
          <button 
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            Cancel
          </button>
          <button 
            type="button"
            onClick={handleConfirm}
            disabled={selectedUrls.size === 0}
            className="rounded-lg bg-amber-600 px-6 py-2 text-sm font-medium text-white transition hover:bg-amber-700 disabled:opacity-50"
          >
            Insert {selectedUrls.size > 0 ? `(${selectedUrls.size})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
