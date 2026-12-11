/** Keep an unspecified condition distinct from a verified condition statement. */
export function inventoryConditionText(condition: string | null | undefined, locale: 'ja' | 'en'): string {
  return condition?.trim() || (locale === 'ja'
    ? '状態の詳細はお問い合わせください。'
    : 'Please enquire for condition details.');
}

/** Only explicit condition labels support a structured condition classification. */
export function inventorySchemaCondition(condition?: string | null): string | undefined {
  const label = condition?.trim().toLowerCase();
  if (label === 'new' || label === '新品') return 'https://schema.org/NewCondition';
  if (label === 'used' || label === '中古' || label === '中古品') return 'https://schema.org/UsedCondition';
  if (label === 'refurbished' || label === '整備済み') return 'https://schema.org/RefurbishedCondition';
  return undefined;
}
