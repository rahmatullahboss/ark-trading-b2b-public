import { productMutationSchema } from '../../schemas/product';
import type { z } from 'zod';

export function moveImage(images: string[], fromIndex: number, toIndex: number): string[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= images.length ||
    toIndex >= images.length ||
    fromIndex === toIndex
  ) {
    return images;
  }

  const nextImages = [...images];
  const [movedImage] = nextImages.splice(fromIndex, 1);
  nextImages.splice(toIndex, 0, movedImage);
  return nextImages;
}

type ProductImageInput = string | { url?: string | null } | null | undefined;

type ProductApiInput = {
  name_en?: string | null;
  name_ja?: string | null;
  category?: string | null;
  brand?: string | null;
  model?: string | null;
  year?: string | null;
  condition?: string | null;
  serial_number?: string | null;
  operating_hours?: string | null;
  mileage?: string | null;
  weight?: string | null;
  price?: string | null;
  seo_meta_title?: string | null;
  seo_meta_description?: string | null;
  features?: string | null;
  thumbnail?: string | null;
  status?: string | null;
  is_featured?: boolean | number | null;
  images?: ProductImageInput[];
  yard_id?: string | null;
  ref_number?: string | null;
  notify_subscribers?: boolean | null;
  notify_type?: string | null;
  notify_group_id?: string | null;
  notify_subscribers_list?: string[] | null;
};

type ProductFormInput = z.input<typeof productMutationSchema>;

function normalizeImage(image: ProductImageInput): string | null {
  if (typeof image === 'string') return image;
  if (image && typeof image === 'object' && typeof image.url === 'string') return image.url;
  return null;
}

export function normalizeProductFormValues(input: ProductApiInput): ProductFormInput {
  return {
    ...input,
    name_en: input.name_en ?? '',
    name_ja: input.name_ja ?? '',
    brand: input.brand ?? '',
    model: input.model ?? '',
    year: input.year ?? '',
    condition: input.condition ?? '',
    serial_number: input.serial_number ?? '',
    operating_hours: input.operating_hours ?? '',
    mileage: input.mileage ?? '',
    weight: input.weight ?? '',
    price: input.price ?? 'Ask for Price',
    seo_meta_title: input.seo_meta_title ?? '',
    seo_meta_description: input.seo_meta_description ?? '',
    features: input.features ?? '',
    thumbnail: input.thumbnail ?? undefined,
    category: (input.category ?? 'others') as ProductFormInput['category'],
    status: (input.status ?? 'in_stock') as ProductFormInput['status'],
    is_featured: Boolean(input.is_featured),
    images: (input.images ?? []).map(normalizeImage).filter((image): image is string => Boolean(image)),
    yard_id: input.yard_id ?? 'nagoya',
    ref_number: input.ref_number ?? '',
    notify_subscribers: Boolean(input.notify_subscribers),
    notify_type: (input.notify_type ?? 'all') as ProductFormInput['notify_type'],
    notify_group_id: input.notify_group_id ?? '',
    notify_subscribers_list: input.notify_subscribers_list ?? [],
  };
}
