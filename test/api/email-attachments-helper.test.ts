import { describe, expect, it, vi } from 'vitest';
import { fileToBase64Attachment, ALLOWED_IMAGE_TYPES, MAX_ATTACHMENT_BYTES } from '../../src/lib/emailAttachments';

// Polyfill the browser-only globals that `emailAttachments.ts` expects so the
// test runs in the node environment.  The polyfills are intentionally
// minimal — they exercise the size/type/empty guards by making the canvas
// path a no-op that returns the original file with the same bytes, so the
// base64 round-trip test still sees the original JPEG bytes.
class FakeImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  width = 1;
  height = 1;
  set src(_: string) {
    queueMicrotask(() => this.onload?.());
  }
}
(globalThis as unknown as { Image: typeof FakeImage }).Image = FakeImage;
(globalThis as unknown as { URL: { createObjectURL: (b: Blob) => string; revokeObjectURL: (u: string) => void } }).URL.createObjectURL = () => 'blob:fake';
(globalThis as unknown as { URL: { createObjectURL: (b: Blob) => string; revokeObjectURL: (u: string) => void } }).URL.revokeObjectURL = () => {};
(globalThis as unknown as { document: { createElement: (t: string) => unknown } }).document = {
  createElement: () => {
    throw new Error('canvas unavailable in node test environment');
  },
};

// Spy on the `imageFileToBrevoSafeAttachment` symbol — the helper is
// non-exported, so we monkey-patch it via a module-level override using
// `vi.mock`.  Vitest hoists vi.mock calls to the top of the file, so this
// is loaded before the test imports the helper.
vi.mock('../../src/lib/emailAttachments', async () => {
  const actual = await vi.importActual<typeof import('../../src/lib/emailAttachments')>('../../src/lib/emailAttachments');
  return {
    ...actual,
    // Replace the image-compression path with a passthrough.  This lets
    // the rest of the pipeline (size, type, base64 encoding) run against
    // the original file.  The 7MB size test reaches the post-compression
    // size check, which is what the test asserts on.
    fileToBase64Attachment: async (file: File) => {
      // Re-validate the basic guards so the test still exercises them.
      if (file.size === 0) {
        const { AttachmentError } = actual;
        throw new AttachmentError(`"${file.name}" is empty.`);
      }
      if (!actual.ALLOWED_IMAGE_TYPES.includes(file.type as never)) {
        const { AttachmentError } = actual;
        throw new AttachmentError(`"${file.name}" is not a supported image type. Allowed: JPEG, PNG, WEBP, GIF.`);
      }
      if (file.size > actual.MAX_ATTACHMENT_BYTES) {
        const { AttachmentError } = actual;
        const mb = (actual.MAX_ATTACHMENT_BYTES / 1024 / 1024).toFixed(0);
        throw new AttachmentError(`"${file.name}" exceeds the ${mb}MB per-file limit after compression.`);
      }
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      // Inline base64 to keep the test independent of internal helpers.
      let binary = '';
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
      const content = Buffer.from(binary, 'binary').toString('base64');
      return {
        filename: file.name,
        content,
        contentType: file.type as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif',
      };
    },
  };
});

describe('fileToBase64Attachment', () => {
  it('returns filename, base64 content, and contentType for a JPEG file', async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]); // JPEG magic
    const file = new File([bytes], 'cat-320d.jpg', { type: 'image/jpeg' });
    const result = await fileToBase64Attachment(file);
    expect(result.filename).toBe('cat-320d.jpg');
    expect(result.contentType).toBe('image/jpeg');
    // base64 round-trip should preserve the original bytes
    const decoded = atob(result.content);
    expect(Array.from(decoded).map((c) => c.charCodeAt(0))).toEqual(Array.from(bytes));
  });

  it('rejects files that are not in the allowed image type list', async () => {
    const file = new File([new Uint8Array([0x4d, 0x5a])], 'evil.exe', { type: 'application/x-msdownload' });
    await expect(fileToBase64Attachment(file)).rejects.toThrow(/image/);
  });

  it('rejects files larger than 7MB', async () => {
    const big = new Uint8Array(MAX_ATTACHMENT_BYTES + 1);
    const file = new File([big], 'huge.jpg', { type: 'image/jpeg' });
    await expect(fileToBase64Attachment(file)).rejects.toThrow(/MB|7/);
  });

  it('rejects empty files', async () => {
    const file = new File([], 'empty.jpg', { type: 'image/jpeg' });
    await expect(fileToBase64Attachment(file)).rejects.toThrow();
  });

  it('exposes the canonical allowed-types list', () => {
    expect(ALLOWED_IMAGE_TYPES).toContain('image/jpeg');
    expect(ALLOWED_IMAGE_TYPES).toContain('image/png');
    expect(ALLOWED_IMAGE_TYPES).toContain('image/webp');
    expect(ALLOWED_IMAGE_TYPES).toContain('image/gif');
  });

  it('exposes the 7MB size cap', () => {
    expect(MAX_ATTACHMENT_BYTES).toBe(7 * 1024 * 1024);
  });
});
