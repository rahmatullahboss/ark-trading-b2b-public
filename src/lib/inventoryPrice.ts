export type InventoryLocale = 'ja' | 'en';

export function parseInventoryPrice(raw: string | number | null | undefined, explicitCurrency?: string): { price: number; priceCurrency: string } | null {
  if (raw == null) return null;
  const text = String(raw).trim();
  if (!text) return null;
  // Accept only complete, unambiguous prices, including the legacy US$. format.
  const match = text.match(/^(?:(US\$\.?|USD|\$|JPY|¥|￥)\s*)?(\d+(?:\.\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?)(?:\s*(USD|JPY))?$/i);
  if (!match) return null;
  const currencyFor = (token?: string) => token ? (/^(?:JPY|¥|￥)$/i.test(token) ? 'JPY' : 'USD') : undefined;
  const prefix = currencyFor(match[1]);
  const suffix = currencyFor(match[3]);
  const explicit = explicitCurrency?.trim().toUpperCase() || undefined;
  if (explicit && !/^[A-Z]{3}$/.test(explicit)) return null;
  const currencies = [prefix, suffix, explicit].filter(Boolean);
  if (new Set(currencies).size > 1) return null;
  const price = Number(match[2].replace(/,/g, ''));
  if (!Number.isFinite(price) || price <= 0) return null;
  return { price, priceCurrency: explicit || prefix || suffix || 'JPY' };
}

export function formatInventoryPrice(raw: string | number | null | undefined, locale: InventoryLocale, explicitCurrency?: string): string {
  const parsed = parseInventoryPrice(raw, explicitCurrency);
  if (!parsed) return locale === 'ja' ? '価格を問い合わせる' : 'Ask for Price';
  const amount = new Intl.NumberFormat('en-US', { maximumFractionDigits: 20 }).format(parsed.price);
  if (parsed.priceCurrency === 'JPY') return '¥' + amount;
  return parsed.priceCurrency + ' ' + amount;
}
