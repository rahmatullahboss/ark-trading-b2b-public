const DEFAULT_MAX_DIMENSION = 1600;

export type ImageOutputFormat = 'webp' | 'jpeg';

const IMAGE_FORMATS: Record<ImageOutputFormat, { mimeType: string; extension: string }> = {
  webp: { mimeType: 'image/webp', extension: 'webp' },
  jpeg: { mimeType: 'image/jpeg', extension: 'jpg' },
};

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export function constrainDimensions(
  width: number,
  height: number,
  maxDimension = DEFAULT_MAX_DIMENSION
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width, height };
  }

  const longestSide = Math.max(width, height);
  if (longestSide <= maxDimension) {
    return { width, height };
  }

  const scale = maxDimension / longestSide;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export async function compressToWebP(
  file: File,
  quality = 0.80,
  maxDimension = DEFAULT_MAX_DIMENSION,
  format: ImageOutputFormat = 'webp'
): Promise<File> {
  if (!file.type.startsWith('image/')) return file;

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const canvas = document.createElement('canvas');
      const dimensions = constrainDimensions(img.width, img.height, maxDimension);
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }

      if (format === 'jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const requestedMimeType = IMAGE_FORMATS[format].mimeType;
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Canvas to Blob failed'));
            return;
          }

          // Some browsers silently fall back to PNG when a requested encoder
          // is unsupported. Preserve the MIME type the browser actually
          // produced so the filename, upload metadata, and bytes stay aligned.
          const actualMimeType = blob.type || requestedMimeType;
          const extension = MIME_EXTENSIONS[actualMimeType] || IMAGE_FORMATS[format].extension;
          const baseName = file.name.replace(/\.[^/.]+$/, '');
          const newName = `${baseName}.${extension}`;
          resolve(new File([blob], newName, { type: actualMimeType }));
        },
        requestedMimeType,
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image'));
    };

    img.src = objectUrl;
  });
}

export async function uploadRemoteImageAsJpeg(
  url: string,
  quality = 0.82,
  maxDimension = DEFAULT_MAX_DIMENSION
): Promise<{ filename: string; url: string }> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Failed to load the existing product image for email compatibility.');
  }

  const blob = await response.blob();
  const pathname = url.split(/[?#]/, 1)[0] || '';
  const sourceName = pathname.split('/').pop() || 'product-image.webp';
  const file = new File([blob], sourceName, {
    type: blob.type || 'image/webp',
  });

  return uploadCompressedImage(file, quality, maxDimension, 'jpeg');
}

export async function uploadCompressedImage(
  file: File,
  quality = 0.80,
  maxDimension = DEFAULT_MAX_DIMENSION,
  format: ImageOutputFormat = 'webp'
): Promise<{ filename: string; url: string }> {
  const compressedFile = await compressToWebP(file, quality, maxDimension, format);
  const formData = new FormData();
  formData.append('file', compressedFile);

  const res = await fetch('/api/upload', {
    method: 'POST',
    body: formData,
  });

  const data = await res.json() as { filename?: string; url?: string; message?: string; error?: string };
  if (!res.ok || !data.url || !data.filename) {
    throw new Error(data.error || data.message || 'Upload failed');
  }

  return { filename: data.filename, url: data.url };
}
