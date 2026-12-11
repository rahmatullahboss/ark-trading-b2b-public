import React, { useState } from 'react';
import { Menu, X, Phone, Mail, Globe, Clock } from 'lucide-react';
import { useTranslations, useTranslatedPath } from '../i18n/utils';
import type { ui } from '../i18n/ui';
import { getSiteMediaUrl } from '../lib/siteMedia';
import { CONTACT_EMAIL, WHATSAPP_DISPLAY } from '../lib/config';
import { getWhatsAppUrl } from '../lib/contact';

export default function DarkHeader({ lang = 'ja' }: { lang?: keyof typeof ui }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const t = useTranslations(lang);
  const translatePath = useTranslatedPath(lang);
  const logoUrl = getSiteMediaUrl('logo');
  const whatsappUrl = getWhatsAppUrl('Hello Ark Trading, I have an inquiry.');
  
  const [japanTime, setJapanTime] = useState<string>('');

  React.useEffect(() => {
    const updateTime = () => {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Tokyo',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
      setJapanTime(formatter.format(new Date()) + ' (JST)');
    };
    
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const toggleLanguage = () => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      if (path.startsWith('/en')) {
        window.location.href = path.replace('/en', '') || '/';
      } else {
        window.location.href = '/en' + path;
      }
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-slate-950 border-b border-slate-800/80 backdrop-blur-md shadow-sm">
      {/* Micro-Header for Trust and Direct Contact */}
      <div className="bg-slate-900 text-slate-400 py-2 px-4 sm:px-6 lg:px-8 text-xs font-medium flex justify-between items-center hidden sm:flex">
        <div className="flex items-center gap-6">
          <a href={`mailto:${CONTACT_EMAIL}`} className="flex items-center gap-1.5 hover:text-white transition">
            <Mail className="w-3.5 h-3.5" /> {CONTACT_EMAIL}
          </a>
          <a href={whatsappUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-white transition">
            <Phone className="w-3.5 h-3.5" /> {WHATSAPP_DISPLAY} (WhatsApp 24/7)
          </a>
        </div>
        <div className="flex items-center gap-4">
          {japanTime && (
            <div className="flex items-center gap-1.5 text-white font-bold tracking-wider">
              <Clock className="w-4 h-4" /> Japan: {japanTime}
            </div>
          )}
           <button onClick={toggleLanguage} className="hover:text-white transition-colors flex items-center gap-1.5 font-bold bg-slate-800 px-3 py-1 rounded-full"><Globe className="w-3.5 h-3.5"/> EN / 日本語</button>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
        <div className="flex h-[72px] lg:h-[72px] items-center justify-between">
          <div className="flex items-center gap-4 sm:gap-10">
            {/* Logo */}
            <a href={translatePath("/")} className="flex items-center group shrink-0">
              <img
                src={logoUrl}
                alt="Ark Trading LLC"
                className="h-[52px] sm:h-[48px] lg:h-[60px] w-auto max-w-[220px] sm:max-w-none object-contain transition-transform group-hover:scale-105"
              />
            </a>

            <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold text-slate-300">
              <a href={translatePath("/")} className="hover:text-white transition-colors">{t('nav.home')}</a>
              <a href={translatePath("/inventory")} className="hover:text-white transition-colors">{t('nav.inventory')}</a>
              <a href={translatePath("/services")} className="hover:text-white transition-colors">{t('nav.services')}</a>
              <a href={translatePath("/about")} className="hover:text-white transition-colors">{t('nav.about')}</a>
              <a href={translatePath("/blog")} className="hover:text-white transition-colors">{t('nav.news')}</a>
              <a href={translatePath("/contact/")} className="hover:text-white transition-colors">{t('nav.contact')}</a>
            </nav>
          </div>

          <div className="hidden lg:flex items-center gap-4">
            <a href={translatePath("/inventory")} className="bg-brand-red hover:bg-red-700 text-white px-6 py-2.5 rounded-lg font-bold text-sm transition-all shadow-md hover:shadow-lg hover:-translate-y-0.5">{t('nav.explore')}</a>
          </div>

          {/* Mobile menu button */}
          <div className="lg:hidden flex items-center gap-4">
            <button onClick={toggleLanguage} className="text-slate-300 font-bold text-sm flex items-center gap-1 hover:text-white"><Globe className="w-4 h-4"/> EN / JP</button>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="text-slate-300 hover:text-white p-2 bg-slate-800 rounded-md"
            >
              <span className="sr-only">Open main menu</span>
              {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Panel */}
      {isMobileMenuOpen && (
        <div className="lg:hidden absolute top-full left-0 w-full bg-slate-950 border-b border-slate-800 shadow-xl animate-fade-in">
          <div className="px-4 py-6 space-y-4 font-semibold text-slate-200">
            <a href={translatePath("/")} className="block pb-3 border-b border-slate-800 hover:text-white">{t('nav.home')}</a>
            <a href={translatePath("/inventory")} className="block pb-3 border-b border-slate-800 hover:text-white">{t('nav.inventory')}</a>
            <a href={translatePath("/services")} className="block pb-3 border-b border-slate-800 hover:text-white">{t('nav.services')}</a>
            <a href={translatePath("/about")} className="block pb-3 border-b border-slate-800 hover:text-white">{t('nav.about')}</a>
            <a href={translatePath("/blog")} className="block pb-3 border-b border-slate-800 hover:text-white">{t('nav.news')}</a>
            <a href={translatePath("/contact/")} className="block pb-3 border-b border-slate-800 hover:text-white">{t('nav.contact')}</a>

            <div className="pt-4 grid gap-3">
              <a href={translatePath("/inventory")} className="w-full text-center bg-brand-red text-white py-3 rounded-lg font-bold">{t('nav.view')}</a>
              <a href={whatsappUrl} target="_blank" rel="noreferrer" className="w-full flex items-center justify-center gap-2 bg-[#25D366] text-white py-3 rounded-lg font-bold">
                <Phone className="w-5 h-5" /> {t('nav.support')}
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
