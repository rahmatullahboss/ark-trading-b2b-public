import type { Locale } from '../i18n/utils';

export type ProductStatus = 'new' | 'sold_out' | 'coming_soon' | 'in_stock' | string;

export function getProductStatusBadge(status: ProductStatus, locale: Locale) {
  switch (status) {
    case 'new':
      return {
        label: locale === 'ja' ? '新着' : 'NEW',
        ribbonWidthClass: 'w-28 sm:w-36',
        ribbonMinWidth: '7rem',
        cardBgClass: 'bg-blue-600',
        detailClass: 'text-blue-700 bg-blue-100',
        ribbonColor: 'var(--color-primary)',
      };
    case 'sold_out':
      return {
        label: locale === 'ja' ? '売切れ' : 'SOLD OUT',
        ribbonWidthClass: 'w-32 sm:w-40',
        ribbonMinWidth: '8rem',
        cardBgClass: 'bg-red-600',
        detailClass: 'text-red-700 bg-red-100',
        ribbonColor: 'var(--color-accent)',
      };
    case 'coming_soon':
      return {
        label: locale === 'ja' ? '近日入荷' : 'COMING SOON',
        ribbonWidthClass: 'w-36 sm:w-44',
        ribbonMinWidth: '9rem',
        cardBgClass: 'bg-amber-600',
        detailClass: 'text-amber-700 bg-amber-100',
        ribbonColor: '#d97706',
      };
    default:
      return {
        label: locale === 'ja' ? '在庫あり' : 'IN STOCK',
        ribbonWidthClass: 'w-28 sm:w-36',
        ribbonMinWidth: '7rem',
        cardBgClass: 'bg-green-600',
        detailClass: 'text-green-700 bg-green-100',
        ribbonColor: 'var(--color-success)',
      };
  }
}
