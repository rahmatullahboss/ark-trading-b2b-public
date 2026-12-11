import { defineCollection } from 'astro:content';
import { z } from 'zod';
import { glob } from 'astro/loaders';

const products = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/products' }),
  schema: z.object({
    name: z.string(),
    nameJa: z.string(),
    category: z.enum(['excavator', 'mini_excavator', 'wheel_loader', 'forklift', 'others']),
    brand: z.string(),
    model: z.string(),
    year: z.string().optional(),
    condition: z.string().optional(),
    serialNumber: z.string().optional(),
    operatingHours: z.string().optional(),
    weight: z.string().optional(),
    thumbnail: z.string().optional(),
    images: z.array(z.string()).default([]),
    inStock: z.boolean().default(true),
    featured: z.boolean().default(false),
  }),
});

export const collections = { products };
