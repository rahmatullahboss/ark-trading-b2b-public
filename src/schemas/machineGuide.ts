import { z } from 'zod';

export const MACHINE_GUIDE_TYPES = [
  'excavator', 'mini_excavator', 'bulldozer', 'wheel_loader',
  'crane', 'dump_truck', 'forklift', 'generator',
] as const;

export type MachineGuideType = (typeof MACHINE_GUIDE_TYPES)[number];

const slugRegex = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const imageRowSchema = z.object({
  url: z.string().min(1),
  altText: z.string().optional(),
});

export const specRowSchema = z.object({
  labelEn: z.string().min(1),
  labelJa: z.string().optional().default(''),
  valueEn: z.string().min(1),
  valueJa: z.string().optional().default(''),
  unit: z.string().optional(),
});

export const faqRowSchema = z.object({
  questionEn: z.string().min(1),
  questionJa: z.string().optional().default(''),
  answerEn: z.string().min(1),
  answerJa: z.string().optional().default(''),
});

export const pageOptionsSchema = z.object({
  showInquiryButton: z.boolean().optional().default(true),
  showSpecsTable: z.boolean().optional().default(true),
  showFaqSection: z.boolean().optional().default(true),
  showRelatedMachines: z.boolean().optional().default(true),
  featuredOnHomepage: z.boolean().optional().default(false),
}).default({
  showInquiryButton: true,
  showSpecsTable: true,
  showFaqSection: true,
  showRelatedMachines: true,
  featuredOnHomepage: false,
});

export const machineGuideCreateSchema = z.object({
  slug: z.string().regex(slugRegex, 'Slug must be lowercase letters, numbers, and hyphens only.'),
  brand: z.string().min(1),
  type: z.enum(MACHINE_GUIDE_TYPES),
  modelSeries: z.string().optional(),
  modelNumber: z.string().optional(),
  weightClass: z.string().optional(),
  productionYears: z.string().optional(),
  exportFrom: z.string().optional(),
  titleEn: z.string().min(1),
  titleJa: z.string().optional().default(''),
  descriptionEn: z.string().optional(),
  descriptionJa: z.string().optional(),
  metaTitleEn: z.string().optional(),
  metaTitleJa: z.string().optional(),
  metaDescriptionEn: z.string().optional(),
  metaDescriptionJa: z.string().optional(),
  status: z.enum(['draft', 'published']).default('draft'),
  specs: z.array(specRowSchema).optional(),
  faqs: z.array(faqRowSchema).optional(),
  images: z.array(imageRowSchema).optional().default([]),
  tags: z.array(z.string().min(1).max(60)).max(50).optional().default([]),
  relatedIds: z.array(z.string().min(1)).max(20).optional().default([]),
  pageOptions: pageOptionsSchema,
});

export const machineGuideUpdateSchema = z.object({
  slug: z
    .string()
    .regex(slugRegex, 'Slug must be lowercase letters, numbers, and hyphens only.')
    .optional(),
  brand: z.string().min(1).optional(),
  type: z.enum(MACHINE_GUIDE_TYPES).optional(),
  modelSeries: z.string().optional(),
  modelNumber: z.string().optional(),
  weightClass: z.string().optional(),
  productionYears: z.string().optional(),
  exportFrom: z.string().optional(),
  titleEn: z.string().min(1).optional(),
  titleJa: z.string().optional(),
  descriptionEn: z.string().optional(),
  descriptionJa: z.string().optional(),
  metaTitleEn: z.string().optional(),
  metaTitleJa: z.string().optional(),
  metaDescriptionEn: z.string().optional(),
  metaDescriptionJa: z.string().optional(),
  status: z.enum(['draft', 'published']).optional(),
  specs: z.array(specRowSchema).optional(),
  faqs: z.array(faqRowSchema).optional(),
  images: z.array(imageRowSchema).optional(),
  tags: z.array(z.string().min(1).max(60)).max(50).optional(),
  relatedIds: z.array(z.string().min(1)).max(20).optional(),
  pageOptions: pageOptionsSchema.optional(),
});

export type MachineGuideCreateInput = z.infer<typeof machineGuideCreateSchema>;
export type MachineGuideUpdateInput = z.infer<typeof machineGuideUpdateSchema>;
