import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const AD_BANNERS = [
  {
    id: 1,
    title: 'Sewa Iklan Gecko & Promosi Farm',
    desc: 'Tingkatkan jangkauan reputasi farm Anda ke penghobi dan breeder gecko di seluruh dunia.',
    phone: '082229331703',
    ctaText: 'Whatsapp (admin) : 082229331703',
    waText: 'Halo Admin GeckoHub, saya tertarik sewa pasang iklan banner promosi farm gecko.',
    image: 'https://images.unsplash.com/photo-1574786198875-49f5d09fda4d?w=800&auto=format&fit=crop&q=80'
  },
  {
    id: 3,
    title: 'Sewa Iklan Produk Feeding Gecko',
    desc: 'Tingkatkan jangkauan produk, dan perluas peluang penjualan Anda.',
    phone: '082229331703',
    ctaText: 'Whatsapp (admin) : 082229331703',
    waText: 'Halo Admin GeckoHub, saya ingin pasang banner iklan produk pakan/suplemen reptil.',
    image: 'https://images.unsplash.com/photo-1533227268428-f9ed0900fb3b?w=800&auto=format&fit=crop&q=80'
  }
];

export const AdBannerCarousel: React.FC = React.memo(() => {
  const [currentAdIndex, setCurrentAdIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      setCurrentAdIndex((prev) => (prev + 1) % AD_BANNERS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  const activeBanner = AD_BANNERS[currentAdIndex % AD_BANNERS.length] || AD_BANNERS[0];

  return (
    <div className="relative rounded-2xl bg-gradient-to-r from-emerald-950/70 via-neutral-900 to-neutral-950 border border-emerald-500/40 p-4 sm:p-6 shadow-xl overflow-hidden group">
      {/* Lightweight Background Glow (no GPU blur pass) */}
      <div className="absolute top-0 right-0 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.12)_0%,transparent_70%)] pointer-events-none" />

      <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-2 flex-1">
          <h3 className="text-base sm:text-xl font-black text-white tracking-tight leading-snug">
            {activeBanner.title}
          </h3>

          <p className="text-xs sm:text-[13px] text-neutral-300 leading-relaxed max-w-xl lg:max-w-2xl text-justify">
            {activeBanner.desc}
          </p>
        </div>

        {/* Direct WhatsApp Action Button with Info Text Above */}
        <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0 w-full md:w-auto">
          <p className="text-[11px] text-neutral-300 font-medium text-left sm:text-right">
            Hubungi admin untuk harga dan pesan slot iklan
          </p>
          <a
            href={`https://wa.me/6282229331703?text=${encodeURIComponent(activeBanner.waText)}`}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-neutral-950 font-bold rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer whitespace-nowrap w-full sm:w-auto"
            title="Hubungi Admin via WhatsApp"
          >
            <span>Whatsapp (admin) : 082229331703</span>
          </a>
        </div>
      </div>

      {/* Slider Navigation Controls & Dots */}
      <div className="flex items-center justify-between pt-3 mt-3 border-t border-neutral-800/80">
        <div className="flex items-center gap-1.5">
          {AD_BANNERS.map((ad, idx) => (
            <button
              key={ad.id}
              onClick={() => setCurrentAdIndex(idx)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                currentAdIndex === idx ? 'w-6 bg-emerald-400' : 'w-2 bg-neutral-700 hover:bg-neutral-500'
              }`}
              title={`Iklan ke-${idx + 1}`}
            />
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setCurrentAdIndex((prev) => (prev - 1 + AD_BANNERS.length) % AD_BANNERS.length)}
            className="p-1 rounded-lg bg-neutral-900/80 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 transition-colors cursor-pointer"
            title="Iklan Sebelumnya"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setCurrentAdIndex((prev) => (prev + 1) % AD_BANNERS.length)}
            className="p-1 rounded-lg bg-neutral-900/80 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 transition-colors cursor-pointer"
            title="Iklan Berikutnya"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
});
