import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function read(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

const productEditSource = read('../../src/admin/pages/ProductEdit.tsx');
const imageUploadSource = read('../../src/admin/utils/imageUpload.ts');
const uploadRouteSource = read('../../src/routes/upload.ts');
const newsletterConsumerSource = read('../../src/newsletter-consumer.ts');
const representativeJpegUrl = new URL('../../public/assets/site-representative-email.jpg', import.meta.url);

describe('inventory notification email image compatibility', () => {
  it('uploads product images as email-compatible JPEG instead of WebP', () => {
    expect(productEditSource).toContain("uploadCompressedImage(file, 0.82, 1600, 'jpeg')");
  });

  it('converts an existing WebP thumbnail before sending an update notification', () => {
    expect(productEditSource).toContain('uploadRemoteImageAsJpeg');
    expect(productEditSource).toContain("isWebPImageUrl(submitImages[0])");
    expect(imageUploadSource).toContain('export async function uploadRemoteImageAsJpeg');
  });

  it('keeps the browser-returned image MIME instead of forcing a mismatched WebP label', () => {
    expect(imageUploadSource).toContain('const actualMimeType = blob.type');
    expect(imageUploadSource).not.toContain("new File([blob], newName, { type: 'image/webp' })");
  });

  it('normalizes stored upload extension and content-type from image magic bytes', () => {
    expect(uploadRouteSource).toContain('detectImageFileType(uint8Array)');
    expect(uploadRouteSource).toContain('detectedImage.extension');
    expect(uploadRouteSource).toContain('httpMetadata: { contentType: detectedImage.mimeType }');
  });

  it('uses a real JPEG representative image in inventory notification emails', () => {
    expect(newsletterConsumerSource).toContain('/assets/site-representative-email.jpg');
    expect(newsletterConsumerSource).not.toContain('/assets/site-representative-v2.png');

    expect(existsSync(representativeJpegUrl)).toBe(true);
    if (existsSync(representativeJpegUrl)) {
      const bytes = readFileSync(representativeJpegUrl);
      expect(Array.from(bytes.subarray(0, 2))).toEqual([0xff, 0xd8]);
    }
  });
});
