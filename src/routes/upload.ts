import { Hono } from 'hono';
import { requireAuth } from '../middleware/auth';
import type { Env } from '../worker';
import { HTTPException } from 'hono/http-exception';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // Fix #3: 10MB max per file

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);

type DetectedImageFileType = {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  extension: 'jpg' | 'png' | 'webp' | 'gif';
};

// SEC-03: Detect the real file type from magic bytes so R2 metadata and the
// stored extension cannot disagree with the uploaded image bytes.
export function detectImageFileType(buffer: Uint8Array): DetectedImageFileType | null {
  // JPEG: FF D8 FF
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47 &&
    buffer[4] === 0x0D && buffer[5] === 0x0A && buffer[6] === 0x1A && buffer[7] === 0x0A
  ) {
    return { mimeType: 'image/png', extension: 'png' };
  }
  // WEBP: RIFF .... WEBP
  if (
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) {
    return { mimeType: 'image/webp', extension: 'webp' };
  }
  // GIF: GIF87a or GIF89a
  if (
    buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) && buffer[5] === 0x61
  ) {
    return { mimeType: 'image/gif', extension: 'gif' };
  }
  return null;
}

const upload = new Hono<{ Bindings: Env }>();

// Upload an image (protected)
upload.post('/', requireAuth, async (c) => {
  const body = await c.req.parseBody();
  const file = body['file'];

  if (!(file instanceof File)) {
    throw new HTTPException(400, { message: 'No file uploaded or invalid format' });
  }

  // Basic validation (Client-provided)
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new HTTPException(400, { message: 'Only JPG, PNG, WEBP, and GIF images are allowed' });
  }

  // Sanitize extension and check whitelist
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new HTTPException(400, { message: 'Invalid file extension' });
  }

  // Fix #3: Enforce file size limit
  if (file.size > MAX_FILE_SIZE) {
    throw new HTTPException(400, { message: `File too large. Max size is ${MAX_FILE_SIZE / 1024 / 1024}MB` });
  }

  const arrayBuffer = await file.arrayBuffer();
  const uint8Array = new Uint8Array(arrayBuffer);

  const detectedImage = detectImageFileType(uint8Array);
  if (!detectedImage) {
    throw new HTTPException(400, { message: 'Invalid image file signature (spoofed content type)' });
  }

  // Use crypto UUID for filename instead of user input to prevent path traversal.
  // The detected bytes are authoritative, not the browser-provided filename/MIME.
  const filename = `${crypto.randomUUID()}.${detectedImage.extension}`;

  await c.env.BUCKET.put(filename, arrayBuffer, {
    httpMetadata: { contentType: detectedImage.mimeType },
  });

  return c.json({
    message: 'File uploaded successfully',
    filename,
    url: `/api/upload/${filename}`
  }, 201);
});

const UPLOADED_FILENAME_PATTERN = /^[a-f0-9-]+\.(jpg|jpeg|png|webp|gif)$/i;
const PUBLIC_FILENAME_PATTERN = /^[a-z0-9][a-z0-9._-]*\.(jpg|jpeg|png|webp|gif|ico|svg)$/i;

// List uploaded images (protected)
upload.get('/admin/list', requireAuth, async (c) => {
  try {
    const limit = Number(c.req.query('limit')) || 50;
    const cursor = c.req.query('cursor') || undefined;
    
    const listed = await c.env.BUCKET.list({
      limit: Math.min(limit, 100),
      cursor
    });
    
    // Format the response
    const files = listed.objects.map(obj => ({
      key: obj.key,
      size: obj.size,
      uploadedAt: obj.uploaded,
      url: `/api/upload/${obj.key}`
    }));
    
    // Sort by uploadedAt descending (since R2 list is alphabetical by key)
    files.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
    
    return c.json({
      files,
      truncated: listed.truncated,
      cursor: listed.truncated ? listed.cursor : undefined,
    });
  } catch (err) {
    throw new HTTPException(500, { message: 'Failed to list media files' });
  }
});

// Delete an image (protected)
upload.delete('/:filename', requireAuth, async (c) => {
  const filename = c.req.param('filename');
  if (!UPLOADED_FILENAME_PATTERN.test(filename)) {
    throw new HTTPException(400, { message: 'Invalid filename format' });
  }
  await c.env.BUCKET.delete(filename);
  return c.json({ message: 'File deleted' });
});

// Serve an image (public)
upload.get('/:filename', async (c) => {
  const filename = c.req.param('filename');
  if (!PUBLIC_FILENAME_PATTERN.test(filename)) {
    throw new HTTPException(400, { message: 'Invalid filename format' });
  }
  const object = await c.env.BUCKET.get(filename);

  if (!object) {
    throw new HTTPException(404, { message: 'Image not found' });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  // Cache for 1 year in CDN, 1 day in browser
  headers.set('Cache-Control', 'public, max-age=86400, s-maxage=31536000');

  return new Response(object.body, { headers });
});

export default upload;
