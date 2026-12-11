export const CATEGORY_PARAM_ALIASES: Record<string, string> = {
  excavators: 'excavator',
  excavator: 'excavator',
  mini_excavator: 'mini_excavator',
  'mini-excavator': 'mini_excavator',
  'mini excavator': 'mini_excavator',
  tractors: 'tractor',
  tractor: 'tractor',
  'wheel loaders': 'wheel_loader',
  'wheel loader': 'wheel_loader',
  wheel_loader: 'wheel_loader',
  forklifts: 'forklift',
  forklift: 'forklift',
  'commercial trucks': 'dump_truck',
  'commercial truck': 'dump_truck',
  dump_truck: 'dump_truck',
  'passenger cars': 'used_car',
  'passenger car': 'used_car',
  'passenger vehicles': 'used_car',
  'passenger vehicle': 'used_car',
  'used car': 'used_car',
  used_car: 'used_car',
  generators: 'generator',
  generator: 'generator',
  other: 'others',
  others: 'others',
};

export function normalizeCategoryParam(category: string | null | undefined): string {
  if (!category) return '';
  const normalized = category.trim().toLowerCase().replace(/\s+/g, ' ');
  return CATEGORY_PARAM_ALIASES[normalized] ?? category;
}
