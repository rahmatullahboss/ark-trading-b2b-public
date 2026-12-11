import { z } from 'zod';

const imagePathSchema = z.string().refine(
  (value) => {
    const trimmed = value.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('/')) return true;
    return z.string().url().safeParse(trimmed).success;
  },
  'Image URL must be a valid path or absolute URL',
);

export const gallerySchema = z.object({
  slug: z.string().trim().min(1, 'Slug is required').regex(/^[a-z0-9-]+$/, 'Slug must be lowercase with hyphens'),
  title_en: z.string().trim().min(1, 'English title required'),
  title_ja: z.string().trim().min(1, 'Japanese title required'),
  description_en: z.string().optional().nullable().default(''),
  description_ja: z.string().optional().nullable().default(''),
  status: z.enum(['draft', 'published']).default('published'),
  images: z.array(imagePathSchema).min(1, 'At least one image is required'),
});

export const galleryUpdateSchema = gallerySchema.partial();
