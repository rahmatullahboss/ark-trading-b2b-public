import { CATEGORY_SEO_CONTENT } from './categoryContent';
import { EXPORT_COUNTRY_CONTENT } from './exportContent';

type Locale = 'en' | 'ja';
const normalized = (value: string | null) => (value || '').trim().toLowerCase();
const bounded = (value: string) => value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 500);

/** The existing inquiry product field also serves as the buyer-visible subject. */
export function resolveInquiryContext(params: URLSearchParams, locale: Locale, machineTitle?: string | null) {
  const product = bounded(params.get('product') || '');
  const machine = bounded(machineTitle || '');
  const countryKey = normalized(params.get('country'));
  const categoryKey = normalized(params.get('category'));
  const country = EXPORT_COUNTRY_CONTENT.find(c => [c.slug, c.nameEn, c.nameJa].some(v => normalized(v) === countryKey));
  const category = CATEGORY_SEO_CONTENT.find(c => [c.slug, c.dbCategory, c.nameEn, c.nameJa].some(v => normalized(v) === categoryKey));
  const destination = country ? (locale === 'ja' ? '仕向地: ' + country.nameJa : 'Destination: ' + country.nameEn) : '';
  const categorySubject = category ? (locale === 'ja' ? '機材: ' + category.nameJa : 'Equipment: ' + category.nameEn) : '';
  const primary = product || machine || categorySubject;
  // Reserve space for destination even when a long product title is supplied.
  const suffix = destination && primary ? ' | ' + destination : destination;
  const subject = primary ? primary.slice(0, 500 - suffix.length) + suffix : suffix;
  return { subject, product, machine, destination, categorySubject };
}
