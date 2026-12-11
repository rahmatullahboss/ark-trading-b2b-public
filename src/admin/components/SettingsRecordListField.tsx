import { useMemo, useRef, useState } from 'react';
import { ImageIcon, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';

import MediaLibrarySelector from './MediaLibrarySelector';
import { uploadCompressedImage } from '../utils/imageUpload';
import { deleteUploadByUrl } from '../utils/uploadCleanup';

type RecordField = {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'image';
  placeholder?: string;
};

type SettingsRecordListFieldProps<T extends Record<string, string>> = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  helpText?: string;
  fields: RecordField[];
  parseValue: (value: string) => T[];
  serializeValue: (items: T[]) => string;
  createEmptyItem: () => T;
};

export default function SettingsRecordListField<T extends Record<string, string>>({
  label,
  value,
  onChange,
  helpText,
  fields,
  parseValue,
  serializeValue,
  createEmptyItem,
}: SettingsRecordListFieldProps<T>) {
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [libraryState, setLibraryState] = useState<{ index: number; key: string } | null>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const items = useMemo(() => parseValue(value), [parseValue, value]);

  const updateItems = (nextItems: T[]) => {
    onChange(serializeValue(nextItems));
  };

  const updateItemField = (index: number, key: string, nextValue: string) => {
    updateItems(
      items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: nextValue } : item,
      ),
    );
  };

  const handleImageUpload = async (index: number, key: string, file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      toast.error(`${file.name} is too large (max 10MB)`);
      return;
    }

    setUploadingIndex(index);
    try {
      const previousUrl = items[index]?.[key];
      const uploaded = await uploadCompressedImage(file);
      updateItemField(index, key, uploaded.url);

      if (previousUrl && previousUrl !== uploaded.url) {
        await deleteUploadByUrl(previousUrl).catch(() => undefined);
      }

      toast.success('Image uploaded');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Image upload failed');
    } finally {
      setUploadingIndex(null);
      const inputKey = `${index}:${key}`;
      const input = fileInputRefs.current[inputKey];
      if (input) {
        input.value = '';
      }
    }
  };

  const handleRemoveImage = async (index: number, key: string) => {
    const currentUrl = items[index]?.[key];
    if (currentUrl) {
      try {
        await deleteUploadByUrl(currentUrl);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Failed to remove image');
        return;
      }
    }

    updateItemField(index, key, '');
    toast.success('Image removed');
  };

  return (
    <div className="block md:col-span-2">
      <span className="mb-2 block text-sm font-medium text-slate-700">{label}</span>

      <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
        {items.map((item, index) => (
          <div key={`${label}-${index}`} className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-800">{label} #{index + 1}</span>
              <button
                type="button"
                onClick={() => updateItems(items.filter((_, itemIndex) => itemIndex !== index))}
                className="inline-flex items-center gap-2 rounded-md border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                <Trash2 size={14} />
                Remove Card
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {fields.map((field) => {
                if (field.type === 'image') {
                  const imageUrl = item[field.key]?.trim() || '';
                  const inputKey = `${index}:${field.key}`;

                  return (
                    <div key={field.key} className="space-y-3 md:col-span-2">
                      <span className="block text-sm font-medium text-slate-700">{field.label}</span>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <div className="mb-4 flex flex-wrap items-center gap-3">
                          <input
                            ref={(node) => {
                              fileInputRefs.current[inputKey] = node;
                            }}
                            type="file"
                            accept="image/*"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) {
                                void handleImageUpload(index, field.key, file);
                              }
                            }}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => fileInputRefs.current[inputKey]?.click()}
                            disabled={uploadingIndex === index}
                            className="inline-flex items-center gap-2 rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                          >
                            {uploadingIndex === index ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                            {uploadingIndex === index ? 'Uploading...' : 'Upload Image'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setLibraryState({ index, key: field.key })}
                            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <ImageIcon size={16} />
                            Select Existing
                          </button>
                          {imageUrl ? (
                            <button
                              type="button"
                              onClick={() => void handleRemoveImage(index, field.key)}
                              className="inline-flex items-center gap-2 rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={16} />
                              Remove
                            </button>
                          ) : null}
                        </div>

                        {imageUrl ? (
                          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                            <img src={imageUrl} alt={field.label} className="h-48 w-full object-cover" />
                          </div>
                        ) : (
                          <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-500">
                            No image selected
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }

                const isTextarea = field.type === 'textarea';
                return (
                  <label key={field.key} className={isTextarea ? 'block md:col-span-2' : 'block'}>
                    <span className="mb-2 block text-sm font-medium text-slate-700">{field.label}</span>
                    {isTextarea ? (
                      <textarea
                        value={item[field.key] || ''}
                        onChange={(event) => updateItemField(index, field.key, event.target.value)}
                        rows={4}
                        placeholder={field.placeholder}
                        className="min-h-[120px] w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    ) : (
                      <input
                        value={item[field.key] || ''}
                        onChange={(event) => updateItemField(index, field.key, event.target.value)}
                        placeholder={field.placeholder}
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={() => updateItems([...items, createEmptyItem()])}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          <Plus size={16} />
          Add Card
        </button>

        {helpText ? <p className="text-xs text-slate-500">{helpText}</p> : null}
      </div>

      <MediaLibrarySelector
        isOpen={libraryState !== null}
        onClose={() => setLibraryState(null)}
        onSelect={(selectedUrls) => {
          if (!libraryState) return;
          updateItemField(libraryState.index, libraryState.key, selectedUrls[0] || '');
          setLibraryState(null);
        }}
        multiple={false}
      />
    </div>
  );
}
