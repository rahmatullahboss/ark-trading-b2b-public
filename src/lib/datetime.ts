export const SITE_TIME_ZONE = 'Asia/Tokyo';

function toDate(value: string | number | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

function partsToRecord(parts: Intl.DateTimeFormatPart[]): Record<string, string> {
  return parts.reduce<Record<string, string>>((acc, part) => {
    if (part.type !== 'literal') {
      acc[part.type] = part.value;
    }
    return acc;
  }, {});
}

export function formatSiteDateKey(value: string | number | Date): string {
  const parts = partsToRecord(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: SITE_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(toDate(value))
  );

  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function formatSiteDateSlash(value: string | number | Date): string {
  const parts = partsToRecord(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: SITE_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(toDate(value))
  );

  return `${parts.year}/${parts.month}/${parts.day}`;
}

export function formatSiteDate(
  value: string | number | Date,
  locale = 'ja-JP',
  options: Intl.DateTimeFormatOptions = {}
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: SITE_TIME_ZONE,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...options,
  }).format(toDate(value));
}

export function formatSiteDateTime(
  value: string | number | Date,
  locale = 'ja-JP',
  options: Intl.DateTimeFormatOptions = {}
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: SITE_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  }).format(toDate(value));
}

export function formatSiteTime(
  value: string | number | Date,
  locale = 'ja-JP',
  options: Intl.DateTimeFormatOptions = {}
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: SITE_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  }).format(toDate(value));
}
