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

const stringWithDefault = (defaultValue = '') =>
  z.preprocess((val) => val === null ? undefined : val, z.string().optional().default(defaultValue));

const nullableString = z.preprocess((val) => val === null ? undefined : val, z.string().optional().default(''));
const featuredBoolean = z.preprocess((val) => {
  if (val === null || val === undefined || val === '' || val === 0 || val === '0' || val === false) return false;
  if (val === 1 || val === '1' || val === true) return true;
  return val;
}, z.boolean().default(false));

export const productStatusSchema = z.enum(['in_stock', 'sold_out', 'new', 'coming_soon']);

const productFieldShape = {
  name_en: stringWithDefault(),
  name_ja: stringWithDefault(),
  // Category is now a dynamic slug managed in the admin Categories page.
  // We still require snake_case identifiers so the URL helpers (productSlug.ts)
  // and existing data stay valid.
  category: z
    .string()
    .min(1, 'Category is required')
    .max(60)
    .regex(/^[a-z0-9_]+$/, 'Category slug can only contain lowercase letters, numbers, and underscores')
    .optional()
    .default('others'),
  brand: nullableString,
  model: nullableString,
  year: nullableString,
  condition: nullableString,
  serial_number: nullableString,
  operating_hours: nullableString,
  mileage: nullableString,
  weight: nullableString,
  price: z.preprocess((val) => val === null ? undefined : val, z.string().optional().default('Ask for Price')),
  seo_meta_title: nullableString,
  seo_meta_description: nullableString,
  features: nullableString,
  thumbnail: z.preprocess((val) => val === null ? undefined : val, imagePathSchema.optional()),
  status: productStatusSchema.default('in_stock'),
  is_featured: featuredBoolean,
  images: z.array(imagePathSchema).max(10, 'You can upload up to 10 images').optional(),
  ref_number: stringWithDefault(),
  yard_id: z.string().optional().default('nagoya'),
} as const;

function withProductNameFallback<T extends z.ZodObject<any>>(schema: T) {
  return schema
    .superRefine((data, ctx) => {
      const englishName = typeof data.name_en === 'string' ? data.name_en.trim() : '';
      const japaneseName = typeof data.name_ja === 'string' ? data.name_ja.trim() : '';

      if (!englishName && !japaneseName) {
        ctx.addIssue({
          code: "custom",
          message: 'Enter at least one product name',
          path: ['name_en'],
        });
      }
    })
    .transform((data) => {
      const englishName = typeof data.name_en === 'string' ? data.name_en.trim() : '';
      const japaneseName = typeof data.name_ja === 'string' ? data.name_ja.trim() : '';
      const fallbackName = englishName || japaneseName;

      return {
        ...data,
        name_en: englishName || fallbackName,
        name_ja: japaneseName || fallbackName,
      };
    });
}

export const productSchema = withProductNameFallback(z.object(productFieldShape));

export const productUpdateSchema = z.object(productFieldShape).partial();

// Extended schema for product creation/edit forms that include admin-only fields
export const productMutationSchema = withProductNameFallback(z.object({
  ...productFieldShape,
  notify_subscribers: z.boolean().optional().default(false),
  notify_type: z.enum(['all', 'group', 'subscribers']).optional().default('all'),
  notify_group_id: z.string().optional(),
  notify_subscribers_list: z.array(z.string()).optional(),
})).superRefine((data, ctx) => {
  if (data.notify_subscribers) {
    if (data.notify_type === 'group' && (!data.notify_group_id || data.notify_group_id.trim() === '')) {
      ctx.addIssue({
        code: "custom",
        message: 'Please select a specific group to notify',
        path: ['notify_group_id'],
      });
    }
    if (data.notify_type === 'subscribers' && (!data.notify_subscribers_list || data.notify_subscribers_list.length === 0)) {
      ctx.addIssue({
        code: "custom",
        message: 'Please select at least one subscriber',
        path: ['notify_subscribers_list'],
      });
    }
  }
});

export const productMutationUpdateSchema = z.object({
  ...productFieldShape,
  notify_subscribers: z.boolean().optional(),
  notify_type: z.enum(['all', 'group', 'subscribers']).optional(),
  notify_group_id: z.string().optional(),
  notify_subscribers_list: z.array(z.string()).optional(),
}).superRefine((data, ctx) => {
  if (data.notify_subscribers) {
    if (data.notify_type === 'group' && (!data.notify_group_id || data.notify_group_id.trim() === '')) {
      ctx.addIssue({
        code: "custom",
        message: 'Please select a specific group to notify',
        path: ['notify_group_id'],
      });
    }
    if (data.notify_type === 'subscribers' && (!data.notify_subscribers_list || data.notify_subscribers_list.length === 0)) {
      ctx.addIssue({
        code: "custom",
        message: 'Please select at least one subscriber',
        path: ['notify_subscribers_list'],
      });
    }
  }
});
