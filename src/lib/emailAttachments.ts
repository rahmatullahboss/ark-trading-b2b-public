/**
 * Helpers for converting browser File objects into base64 attachments that
 * the marketing email API (Brevo) accepts in its `attachment` payload.
 *
 * The 7MB cap matches the schema validation in routes/marketing.ts — base64
 * inflates the payload by ~33%, so 7MB of base64 is roughly 5MB of binary.
 */

export const MAX_ATTACHMENT_BYTES = 7 * 1024 * 1024;
const DEFAULT_MAX_DIMENSION = 1600;
const DEFAULT_JPEG_QUALITY = 0.82;

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

export interface Base64Attachment {
  filename: string;
  content: string;
  contentType: AllowedImageType;
}

export class AttachmentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AttachmentError';
  }
}

function isAllowedType(type: string): type is AllowedImageType {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(type);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)) as number[]);
  }
  return btoa(binary);
}

function jpegNameFrom(filename: string): string {
  const base = filename.replace(/\.[^/.]+$/, '');
  return `${base || 'attachment'}.jpg`;
}

function constrainDimensions(width: number, height: number, maxDimension = DEFAULT_MAX_DIMENSION) {
  const longestSide = Math.max(width, height);
  if (longestSide <= maxDimension || width <= 0 || height <= 0) {
    return { width, height };
  }
  const scale = maxDimension / longestSide;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

async function imageFileToBrevoSafeAttachment(file: File): Promise<File> {
  if (file.type === 'image/gif') {
    return file;
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const dimensions = constrainDimensions(image.width, image.height);
      const canvas = document.createElement('canvas');
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new AttachmentError(`Failed to process "${file.name}".`));
        return;
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new AttachmentError(`Failed to compress "${file.name}".`));
            return;
          }
          resolve(new File([blob], jpegNameFrom(file.name), { type: 'image/jpeg' }));
        },
        'image/jpeg',
        DEFAULT_JPEG_QUALITY,
      );
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new AttachmentError(`Failed to read "${file.name}".`));
    };

    image.src = objectUrl;
  });
}

/**
 * Convert a browser File into the {filename, content (base64), contentType}
 * shape the API expects. Brevo rejects WebP attachments, so JPEG/PNG/WEBP
 * images are compressed to JPEG first. GIF is preserved so animated GIFs do
 * not become a static frame.
 */
export async function fileToBase64Attachment(file: File): Promise<Base64Attachment> {
  if (file.size === 0) {
    throw new AttachmentError(`"${file.name}" is empty.`);
  }
  if (!isAllowedType(file.type)) {
    throw new AttachmentError(
      `"${file.name}" is not a supported image type. Allowed: JPEG, PNG, WEBP, GIF.`
    );
  }

  const deliverableFile = await imageFileToBrevoSafeAttachment(file);
  if (deliverableFile.size > MAX_ATTACHMENT_BYTES) {
    const mb = (MAX_ATTACHMENT_BYTES / 1024 / 1024).toFixed(0);
    throw new AttachmentError(`"${deliverableFile.name}" exceeds the ${mb}MB per-file limit after compression.`);
  }

  const buf = await deliverableFile.arrayBuffer();
  const bytes = new Uint8Array(buf);
  return {
    filename: deliverableFile.name,
    content: bytesToBase64(bytes),
    contentType: deliverableFile.type as AllowedImageType,
  };
}
