import { CONTACT_EMAIL, SITE_DOMAIN, WHATSAPP_NUMBER } from './config';
import { getSiteMediaUrl } from './siteMedia';

export function buildHomepageSchema() {
  const logoUrl = `${SITE_DOMAIN}${getSiteMediaUrl('logo')}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'LocalBusiness'],
        '@id': `${SITE_DOMAIN}/#organization`,
        name: 'Ark Trading LLC',
        legalName: 'Ark Trading LLC',
        alternateName: ['アークトレーディング', 'Ark Trading', '合同会社アークトレーディング'],
        url: SITE_DOMAIN,
        logo: logoUrl,
        image: logoUrl,
        description:
          'Ark Trading LLC is an official Japanese exporter based in Nagoya, specializing in used heavy machinery, construction equipment, and commercial vehicles for global B2B buyers.',
        foundingDate: '2012-10',
        foundingLocation: {
          '@type': 'Place',
          name: 'Nagoya, Aichi, Japan',
        },
        identifier: 'JP-29384820',
        email: CONTACT_EMAIL,
        telephone: `+${WHATSAPP_NUMBER}`,
        knowsAbout: [
          'Used Heavy Machinery Export',
          'Japanese Auction Proxy Bidding',
          'Container Vanning',
          'RoRo Shipping',
          'Heavy Equipment Inspection',
          '中古重機輸出',
          'オークション代行',
        ],
        contactPoint: [
          {
            '@type': 'ContactPoint',
            telephone: `+${WHATSAPP_NUMBER}`,
            email: CONTACT_EMAIL,
            contactType: 'sales',
            areaServed: 'Global',
            availableLanguage: ['English', 'Japanese', 'Bengali'],
          },
        ],
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Nagoya',
          addressRegion: 'Aichi',
          addressCountry: 'JP',
        },
        areaServed: [
          { '@type': 'Country', name: 'United Arab Emirates' },
          { '@type': 'Country', name: 'Saudi Arabia' },
          { '@type': 'Country', name: 'Australia' },
          { '@type': 'Country', name: 'United States' },
          { '@type': 'Country', name: 'United Kingdom' },
          { '@type': 'Country', name: 'Canada' },
          { '@type': 'Country', name: 'Singapore' },
          { '@type': 'Continent', name: 'Global' },
        ],
        sameAs: [
          'https://www.facebook.com/ArkTradingJP',
          'https://www.instagram.com/arktrading.jp/',
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_DOMAIN}/#website`,
        url: SITE_DOMAIN,
        name: 'Ark Trading LLC',
        publisher: {
          '@id': `${SITE_DOMAIN}/#organization`,
        },
        inLanguage: ['ja-JP', 'en-US'],
      },
    ],
  };
}
