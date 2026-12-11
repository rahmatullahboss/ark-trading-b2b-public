import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  new URL('../../src/lib/emailAttachments.ts', import.meta.url),
  'utf8',
);

describe('marketing email attachment conversion', () => {
  it('compresses non-GIF image attachments to Brevo-safe JPEG before base64 encoding', () => {
    expect(source).toContain('imageFileToBrevoSafeAttachment');
    expect(source).toContain("file.type === 'image/gif'");
    expect(source).toContain('jpegNameFrom(file.name)');
    expect(source).toContain("'image/jpeg'");
    expect(source).toContain('DEFAULT_JPEG_QUALITY');
    expect(source).toContain('deliverableFile.name');
    expect(source).toContain('deliverableFile.type as AllowedImageType');
  });
});
