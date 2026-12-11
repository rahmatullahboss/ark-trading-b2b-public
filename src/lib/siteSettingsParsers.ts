import type { SiteSettingsMap } from './siteSettings';
import { getSettingLines, getSettingString } from './siteSettings';

export type SettingsRecord = string[];
export type ImageCardRecord = {
  title: string;
  description: string;
  image: string;
  href: string;
};

export type CategoryCardRecord = {
  label: string;
  value: string;
  description: string;
  image: string;
};

function splitSettingsLine(line: string): string[] {
  if (line.includes('|')) {
    return line.split('|').map((part) => part.trim());
  }

  if (line.includes('｜')) {
    return line.split('｜').map((part) => part.trim());
  }

  const pathMatch = line.match(/^(.*?)(\/(?:en\/)?[A-Za-z0-9._~!$&'()*+,;=:@%/-]*)$/);
  if (pathMatch) {
    return [pathMatch[1].trim(), pathMatch[2].trim()];
  }

  return [line.trim()];
}

export function parseSettingsRecords(value: string, minParts = 0): SettingsRecord[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map(splitSettingsLine)
    .filter((parts) => parts.length >= minParts && parts.some(Boolean));
}

function parseJsonRecordList<T>(value: string): T[] | null {
  const trimmed = value.trim();
  if (!trimmed.startsWith('[')) {
    return null;
  }

  try {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

const LEGACY_INTERNAL_HREF_ALIASES: Record<string, string> = {
  '/inventory/brands/cat/': '/inventory/brands/caterpillar/',
  '/en/inventory/brands/cat/': '/en/inventory/brands/caterpillar/',
  '/inventory/commercial-trucks/': '/inventory/trucks/',
  '/inventory/passenger-vehicles/': '/inventory/vehicles/',
  '/en/inventory/commercial-trucks/': '/en/inventory/trucks/',
  '/en/inventory/passenger-vehicles/': '/en/inventory/vehicles/',
};

export function normalizeHref(href: string): string {
  if (!href) return href;
  if (
    href.startsWith('http://') ||
    href.startsWith('https://') ||
    href.startsWith('tel:') ||
    href.startsWith('mailto:') ||
    href.startsWith('#')
  ) {
    return href;
  }
  const [path, ...queryAndHashParts] = href.split(/([?#])/);
  const queryAndHash = queryAndHashParts.join('');
  const normalizedPath = path && !path.endsWith('/') ? `${path}/` : path;
  const canonicalPath = LEGACY_INTERNAL_HREF_ALIASES[normalizedPath] || normalizedPath;
  return `${canonicalPath}${queryAndHash}`;
}

export function parseImageCardRecords(value: string): ImageCardRecord[] {
  const jsonRecords = parseJsonRecordList<Partial<ImageCardRecord>>(value);
  if (jsonRecords) {
    return jsonRecords
      .map((item) => ({
        title: (item.title || '').trim(),
        description: (item.description || '').trim(),
        image: (item.image || '').trim(),
        href: normalizeHref((item.href || '').trim()),
      }))
      .filter((item) => item.title && item.image && item.href);
  }

  return parseSettingsRecords(value, 4)
    .map(([title, description, image, href]) => ({ title, description, image, href: normalizeHref(href) }))
    .filter((item) => item.title && item.image && item.href);
}

export function parseCategoryCardRecords(value: string): CategoryCardRecord[] {
  const jsonRecords = parseJsonRecordList<Partial<CategoryCardRecord>>(value);
  if (jsonRecords) {
    return jsonRecords
      .map((item) => ({
        label: (item.label || '').trim(),
        value: (item.value || '').trim(),
        description: (item.description || '').trim(),
        image: (item.image || '').trim(),
      }))
      .filter((item) => item.label && item.value && item.image);
  }

  return parseSettingsRecords(value, 4)
    .map(([label, recordValue, description, image]) => ({
      label,
      value: recordValue,
      description,
      image,
    }))
    .filter((item) => item.label && item.value && item.image);
}

export function getSettingRecords(
  settings: SiteSettingsMap,
  key: string,
  fallback: string[],
  minParts = 0,
): SettingsRecord[] {
  return parseSettingsRecords(getSettingString(settings, key, fallback.join('\n')), minParts);
}

export function getSettingLinkItems(
  settings: SiteSettingsMap,
  key: string,
  fallback: string[],
): Array<{ label: string; href: string }> {
  return getSettingRecords(settings, key, fallback, 2)
    .map(([label, href]) => ({ label, href: normalizeHref(href) }))
    .filter((item) => item.label && item.href);
}

export function getSettingImageCards(
  settings: SiteSettingsMap,
  key: string,
  fallback: string[],
): Array<{ title: string; description: string; image: string; href: string }> {
  return parseImageCardRecords(getSettingString(settings, key, fallback.join('\n')));
}

export function getSettingCategories(
  settings: SiteSettingsMap,
  key: string,
  fallback: string[],
): Array<{ label: string; value: string; description: string; image: string }> {
  return parseCategoryCardRecords(getSettingString(settings, key, fallback.join('\n')));
}

export function getSettingProfileRows(
  settings: SiteSettingsMap,
  key: string,
  fallback: string[],
): Array<{ label: string; value: string }> {
  return getSettingRecords(settings, key, fallback, 2)
    .map(([label, value]) => ({ label, value }))
    .filter((item) => item.label && item.value);
}

export function getSettingTimelineRows(
  settings: SiteSettingsMap,
  key: string,
  fallback: string[],
): Array<{ date: string; event: string }> {
  return getSettingRecords(settings, key, fallback, 2)
    .map(([date, event]) => ({ date, event }))
    .filter((item) => item.date && item.event);
}

export function getSettingImageGallery(
  settings: SiteSettingsMap,
  key: string,
  fallback: string[],
): string[] {
  return getSettingLines(settings, key, fallback);
}
