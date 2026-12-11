import React from 'react';
import { MapPin, Gauge } from 'lucide-react';
import { getProductStatusBadge } from '../lib/productBadge';

export default function ProductCard({ product, locale }: { product?: any; locale?: string }) {
  const p: any = product || {
    id: "",
    name: "",
    price: "",
    brand: "",
    thumbnail: "",
    in_stock: true,
  };
  const isJa = locale === 'ja';
  const baseHref = p.href || (isJa ? `/inventory/${p.urlSlug}` : `/en/inventory/${p.urlSlug}`);
  let href = baseHref;
  if (!baseHref.includes('.') && !baseHref.includes('?')) {
    href = baseHref.endsWith('/') ? baseHref : `${baseHref}/`;
  } else if (baseHref.includes('?')) {
    const [pathPart, queryPart] = baseHref.split('?');
    const pathWithSlash = pathPart.endsWith('/') ? pathPart : `${pathPart}/`;
    href = `${pathWithSlash}?${queryPart}`;
  }
  const badge = getProductStatusBadge(p.status || 'in_stock', locale === 'ja' ? 'ja' : 'en');

  return (
    <a
      href={href}
      className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-lg transition-all duration-300 group flex flex-col h-full cursor-pointer"
    >
      {/* Image Block */}
      <div className="relative h-32 sm:h-40 lg:h-42 bg-slate-200 overflow-hidden">
        <img
          src={p.thumbnail || "/images/ark-logo-golden.png"}
          alt={p.name || 'Product'}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        <div 
          className={`absolute top-3 sm:top-3.5 -right-8 ${badge.ribbonWidthClass} ${badge.cardBgClass} text-white text-[8px] sm:text-[9px] font-black py-1 sm:py-1 text-center shadow-md z-10 tracking-widest leading-none rotate-45`}
        >
          {badge.label}
        </div>
      </div>

      {/* Content Block */}
      <div className="p-3 sm:p-3.5 flex-grow grid grid-rows-[auto,auto,1fr,auto]">
        <div className="hidden sm:block min-h-[14px] text-[10px] font-bold tracking-wide text-slate-400 mb-1">{p.brand}</div>
        <h3 className="min-h-[2.25rem] sm:min-h-[2.6rem] font-bold text-sm sm:text-[15px] lg:text-base text-slate-900 leading-tight mb-2 sm:mb-2.5 group-hover:text-brand-red transition-colors line-clamp-2">
          {p.name}
        </h3>

        <div className="hidden sm:grid min-h-[3.1rem] lg:min-h-[3.4rem] content-start grid-cols-2 gap-y-1 gap-x-2.5 text-[11px] lg:text-[12px] text-slate-600 font-medium mb-3">
          {p.year && <div className="flex items-center gap-1"><Gauge className="w-3 h-3 text-slate-400" /> {p.year}</div>}
          {p.mileage && <div className="flex items-center gap-1"><Gauge className="w-3 h-3 text-slate-400" /> {p.mileage}</div>}
          <div className="flex items-center gap-1"><MapPin className="w-3 h-3 text-slate-400" /> {p.yardName || 'Nagoya Yard'}</div>
          {p.condition && <div className="flex items-center gap-1 text-green-600">{p.condition}</div>}
        </div>

        {/* Action Block */}
        <div className="min-h-[38px] pt-2 sm:pt-2.5 border-t border-slate-100 flex items-center justify-between mt-auto gap-2">
          <span className="font-extrabold text-xs sm:text-[13px] lg:text-sm text-brand-blue leading-none">{p.price || "Ask for Price"}</span>
          <span className="bg-slate-100 group-hover:bg-brand-red group-hover:text-white text-brand-blue px-2 sm:px-2.5 py-1.5 rounded-lg text-[10px] sm:text-[11px] lg:text-xs font-bold transition-colors whitespace-nowrap leading-none">
            {isJa ? '詳細を見る' : 'View Details'}
          </span>
        </div>
      </div>
    </a>
  );
}
