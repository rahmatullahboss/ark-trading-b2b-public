import { ui, defaultLang } from './ui';

export function getLangFromUrl(url: URL) {
  const [, lang] = url.pathname.split('/');
  if (lang in ui) return lang as keyof typeof ui;
  return defaultLang;
}

export function useTranslations(lang: keyof typeof ui) {
  return function t(key: keyof typeof ui[typeof defaultLang]): string {
    return (ui[lang][key] || ui[defaultLang][key]) as string;
  }
}

export function useTranslatedPath(lang: keyof typeof ui) {
  return function translatePath(path: string, l: string = lang) {
    const cleanPath = path.replace(/^\/en/, '').replace(/^\/ja/, '');
    const defaultSlash = (typeof cleanPath === 'string' && cleanPath.startsWith('/')) ? cleanPath : `/${cleanPath}`;
    
    const localePath = l === defaultLang ? defaultSlash : `/${l}${defaultSlash}`;
    if (localePath === '/') return '/';
    if (localePath === '/en/') return '/en/';
    if (localePath.includes('.')) return localePath;

    // Split query and hash
    const [mainPath, queryAndHash] = localePath.split(/([?#].*)/s);
    const withTrailingSlash = mainPath.endsWith('/') ? mainPath : `${mainPath}/`;
    return queryAndHash ? `${withTrailingSlash}${queryAndHash}` : withTrailingSlash;
  }
}

// ============================================
// LEGACY ADAPTERS (For backward compatibility)
// ============================================

export type Locale = 'en' | 'ja';

export function t(lang: Locale | string, key: any): string {
  const safeLang = (lang as keyof typeof ui) || defaultLang;
  const result = useTranslations(safeLang)(key as any);
  return String(result ?? key);
}

export function getLocalePath(lang: Locale | string, path: string) {
  const safeLang = (lang as keyof typeof ui) || defaultLang;
  return useTranslatedPath(safeLang)(path, safeLang);
}

export function getAlternatePath(lang: Locale | string, currentPath: string) {
  const safeLang = (lang as keyof typeof ui) || defaultLang;
  const altLang = safeLang === 'ja' ? 'en' : 'ja';
  
  const cleanPath = currentPath.replace(/^\/en/, '').replace(/^\/ja/, '');
  return useTranslatedPath(safeLang)(cleanPath || '/', altLang);
}

const CATEGORY_LABELS: Record<string, { ja: string; en: string }> = {
  excavator: { ja: '油圧ショベル', en: 'Excavators' },
  mini_excavator: { ja: 'ミニショベル', en: 'Mini Excavators' },
  tractor: { ja: 'トラクター', en: 'Tractors' },
  bulldozer: { ja: 'ブルドーザー', en: 'Bulldozers' },
  wheel_loader: { ja: 'ホイールローダー', en: 'Wheel Loaders' },
  dump_truck: { ja: 'ダンプ・トラック', en: 'Dump Trucks' },
  crane: { ja: 'クレーン', en: 'Cranes' },
  forklift: { ja: 'フォークリフト', en: 'Forklifts' },
  generator: { ja: '発電機', en: 'Generators' },
  attachment: { ja: 'アタッチメント', en: 'Attachments' },
  used_car: { ja: '乗用車', en: 'Passenger Cars' },
  other: { ja: 'その他', en: 'Other' },
  others: { ja: 'その他', en: 'Other' },
};

export function getCategoryLabel(locale: Locale | string, category: string): string {
  const cat = CATEGORY_LABELS[category];
  if (!cat) return category;
  return locale === 'en' ? cat.en : cat.ja;
}
