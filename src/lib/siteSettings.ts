export type SiteSettingValue = string | number | boolean | null;

export type SiteSettingsMap = Record<string, SiteSettingValue>;

const SITE_SETTINGS_CACHE_TTL_MS = 60_000;

type SiteSettingsCacheEntry = {
  expiresAt: number;
  value: SiteSettingsMap;
};

const siteSettingsCache = new Map<string, SiteSettingsCacheEntry>();

type SiteSettingRow = {
  locale: string;
  key: string;
  value: string;
};

export function mergeLocalizedSettings(
  fallbackSettings: SiteSettingsMap,
  localeSettings: SiteSettingsMap,
): SiteSettingsMap {
  return {
    ...fallbackSettings,
    ...localeSettings,
  };
}

function parseStoredValue(value: string): SiteSettingValue {
  try {
    return JSON.parse(value) as SiteSettingValue;
  } catch {
    return value;
  }
}

export async function getSiteSettings(
  db: D1Database,
  locale: string = '*',
): Promise<SiteSettingsMap> {
  const cacheKey = locale || '*';
  const cached = siteSettingsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const { results = [] } = await db
    .prepare(
      `
        SELECT locale, key, value
        FROM site_settings
        WHERE scope = 'global' AND (locale = '*' OR locale = ?)
        ORDER BY CASE WHEN locale = '*' THEN 0 ELSE 1 END
      `,
    )
    .bind(locale)
    .all<SiteSettingRow>();

  const fallbackSettings: SiteSettingsMap = {};
  const localeSettings: SiteSettingsMap = {};

  for (const row of results) {
    const target = row.locale === '*' ? fallbackSettings : localeSettings;
    target[row.key] = parseStoredValue(row.value);
  }

  const merged = mergeLocalizedSettings(fallbackSettings, localeSettings);
  siteSettingsCache.set(cacheKey, {
    expiresAt: Date.now() + SITE_SETTINGS_CACHE_TTL_MS,
    value: merged,
  });

  return merged;
}

export function invalidateSiteSettingsCache(locale?: string): void {
  if (!locale || locale === '*') {
    siteSettingsCache.clear();
    return;
  }

  siteSettingsCache.delete(locale);
  siteSettingsCache.delete('*');
}

export function getSettingString(
  settings: SiteSettingsMap,
  key: string,
  fallback: string,
): string {
  const value = settings[key];
  if (typeof value === 'string' && value.trim().length > 0) return value;
  return String(fallback);
}

export function getSettingNumber(
  settings: SiteSettingsMap,
  key: string,
  fallback: number,
): number {
  const value = settings[key];
  return typeof value === 'number' ? value : fallback;
}

export function getSettingLines(
  settings: SiteSettingsMap,
  key: string,
  fallback: string[],
): string[] {
  const value = settings[key];
  if (typeof value !== 'string') return fallback;

  const lines = value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.length > 0 ? lines : fallback;
}
