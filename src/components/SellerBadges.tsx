import React from 'react';
import { X, BookOpen, Star } from 'lucide-react';

export type SellerBadgeId = 'bronze' | 'silver' | 'gold' | 'platinum' | 'elite';

export interface SellerBadgeTier {
  id: SellerBadgeId;
  name: string;
  shortLabel: string;
  categoryTag: string;
  minDeals: number;
  minRating: number;
  requirementText: string;
  barColor: string;
  pillClass: string;
}

export const SELLER_BADGE_TIERS: SellerBadgeTier[] = [
  {
    id: 'bronze',
    name: 'Bronze Badge',
    shortLabel: 'Bronze',
    categoryTag: 'Pemula',
    minDeals: 5,
    minRating: 4.0,
    requirementText: 'Minimal 5 transaksi selesai dan rating minimal 4,0.',
    barColor: 'bg-amber-600',
    pillClass: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  {
    id: 'silver',
    name: 'Silver Badge',
    shortLabel: 'Silver',
    categoryTag: 'Berkembang',
    minDeals: 20,
    minRating: 4.3,
    requirementText: 'Minimal 20 transaksi selesai dan rating minimal 4,3.',
    barColor: 'bg-slate-400',
    pillClass: 'bg-slate-400/15 text-slate-200 border-slate-400/30',
  },
  {
    id: 'gold',
    name: 'Gold Badge',
    shortLabel: 'Gold',
    categoryTag: 'Terpercaya',
    minDeals: 50,
    minRating: 4.5,
    requirementText: 'Minimal 50 transaksi selesai dan rating minimal 4,5.',
    barColor: 'bg-amber-400',
    pillClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  {
    id: 'platinum',
    name: 'Platinum Badge',
    shortLabel: 'Platinum',
    categoryTag: 'Premium',
    minDeals: 100,
    minRating: 4.8,
    requirementText: 'Minimal 100 transaksi selesai dan rating minimal 4,8.',
    barColor: 'bg-purple-400',
    pillClass: 'bg-slate-500/25 text-slate-200 border-purple-400/40',
  },
  {
    id: 'elite',
    name: 'Elite Badge',
    shortLabel: 'Elite',
    categoryTag: 'Elite',
    minDeals: 250,
    minRating: 5.0,
    requirementText: 'Minimal 250 transaksi selesai dan rating minimal 5.0.',
    barColor: 'bg-indigo-500',
    pillClass: 'bg-purple-500/20 text-purple-200 border-purple-400/40',
  },
];

/**
 * Mengembalikan badge tertinggi yang sudah dicapai seller berdasarkan transaksi sukses & rating minimal,
 * serta target badge berikutnya untuk progress bar Reputasi Seller.
 */
export function getSellerReputationInfo(dealsCount: number, rating: number): {
  currentTier: SellerBadgeTier | null;
  nextTier: SellerBadgeTier | null;
} {
  const safeDeals = Math.max(0, dealsCount || 0);
  const safeRating = Math.max(0, rating || 0);

  let currentTier: SellerBadgeTier | null = null;
  for (let i = SELLER_BADGE_TIERS.length - 1; i >= 0; i--) {
    const tier = SELLER_BADGE_TIERS[i];
    if (safeDeals >= tier.minDeals && safeRating >= tier.minRating) {
      currentTier = tier;
      break;
    }
  }

  let nextTier: SellerBadgeTier | null = null;
  if (!currentTier) {
    nextTier = SELLER_BADGE_TIERS[0];
  } else {
    const idx = SELLER_BADGE_TIERS.findIndex((t) => t.id === currentTier?.id);
    if (idx >= 0 && idx < SELLER_BADGE_TIERS.length - 1) {
      nextTier = SELLER_BADGE_TIERS[idx + 1];
    }
  }

  return { currentTier, nextTier };
}

export const SellerBadgeEmblem: React.FC<{
  tierId: SellerBadgeId;
  className?: string;
}> = ({ tierId, className = 'w-10 h-10' }) => {
  if (tierId === 'bronze') {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="bronzeFrame" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5B076" />
            <stop offset="50%" stopColor="#B8662E" />
            <stop offset="100%" stopColor="#6D3310" />
          </linearGradient>
          <linearGradient id="bronzeInner" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C3C16" />
            <stop offset="100%" stopColor="#3B1906" />
          </linearGradient>
        </defs>
        <path
          d="M12 12L21 17L32 10L43 17L52 12V32C52 44.5 43.2 53.5 32 58C20.8 53.5 12 44.5 12 32V12Z"
          fill="url(#bronzeFrame)"
          stroke="#4E2109"
          strokeWidth="2"
        />
        <path
          d="M17 17.5L23.5 21L32 15.5L40.5 21L47 17.5V31.8C47 41.5 40.3 48.6 32 52.3C23.7 48.6 17 41.5 17 31.8V17.5Z"
          fill="url(#bronzeInner)"
          stroke="#E49658"
          strokeWidth="1.5"
        />
        <circle cx="32" cy="33" r="10.5" fill="#5D2A0D" stroke="#F0A565" strokeWidth="1.8" />
        <path
          d="M32 23.5L34.7 30.3L41.5 33L34.7 35.7L32 42.5L29.3 35.7L22.5 33L29.3 30.3L32 23.5Z"
          fill="#FAD09E"
          stroke="#8C471B"
          strokeWidth="1"
        />
      </svg>
    );
  }

  if (tierId === 'silver') {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="silverFrame" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F3F4F6" />
            <stop offset="50%" stopColor="#B8C0CC" />
            <stop offset="100%" stopColor="#7C8594" />
          </linearGradient>
          <linearGradient id="silverInner" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D8DEE6" />
            <stop offset="100%" stopColor="#9AA3B2" />
          </linearGradient>
        </defs>
        <path
          d="M32 7L51 14V31C51 44.2 42.6 52.8 32 57C21.4 52.8 13 44.2 13 31V14L32 7Z"
          fill="url(#silverFrame)"
          stroke="#646E7D"
          strokeWidth="2"
        />
        <path
          d="M32 11.5L46.5 17V31C46.5 41.3 39.8 48.3 32 51.8C24.2 48.3 17.5 41.3 17.5 31V17L32 11.5Z"
          fill="url(#silverInner)"
          stroke="#FFFFFF"
          strokeOpacity="0.6"
          strokeWidth="1.2"
        />
        <path
          d="M32 20L35.4 27.3L43.4 28.3L37.5 33.9L39 41.8L32 37.9L25 41.8L26.5 33.9L20.6 28.3L28.6 27.3L32 20Z"
          fill="#FFFFFF"
          stroke="#6B7280"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (tierId === 'gold') {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="goldFrame" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF0A8" />
            <stop offset="45%" stopColor="#F5C344" />
            <stop offset="100%" stopColor="#B87E14" />
          </linearGradient>
          <linearGradient id="goldInner" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE484" />
            <stop offset="100%" stopColor="#D99B26" />
          </linearGradient>
        </defs>
        <path
          d="M32 7L51 14V31C51 44.2 42.6 52.8 32 57C21.4 52.8 13 44.2 13 31V14L32 7Z"
          fill="url(#goldFrame)"
          stroke="#9A6708"
          strokeWidth="2"
        />
        <path
          d="M32 11.5L46.5 17V31C46.5 41.3 39.8 48.3 32 51.8C24.2 48.3 17.5 41.3 17.5 31V17L32 11.5Z"
          fill="url(#goldInner)"
          stroke="#FFF7CC"
          strokeWidth="1.2"
        />
        {/* 3 small top stars */}
        <path d="M32 17L33 19.3L35.4 19.6L33.6 21.2L34.1 23.6L32 22.4L29.9 23.6L30.4 21.2L28.6 19.6L31 19.3L32 17Z" fill="#B47608" />
        <path d="M24 20.5L24.8 22.3L26.7 22.5L25.3 23.8L25.6 25.7L24 24.7L22.4 25.7L22.7 23.8L21.3 22.5L23.2 22.3L24 20.5Z" fill="#B47608" />
        <path d="M40 20.5L40.8 22.3L42.7 22.5L41.3 23.8L41.6 25.7L40 24.7L38.4 25.7L38.7 23.8L37.3 22.5L39.2 22.3L40 20.5Z" fill="#B47608" />
        {/* Center circle & star */}
        <circle cx="32" cy="36" r="9.5" fill="#FDE68A" stroke="#B47608" strokeWidth="1.5" />
        <path
          d="M32 29L34.1 33.4L39 34L35.4 37.3L36.3 42.1L32 39.7L27.7 42.1L28.6 37.3L25 34L29.9 33.4L32 29Z"
          fill="#CA8A04"
        />
      </svg>
    );
  }

  if (tierId === 'platinum') {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="platFrame" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E5E7EB" />
            <stop offset="50%" stopColor="#9CA3AF" />
            <stop offset="100%" stopColor="#374151" />
          </linearGradient>
          <linearGradient id="platInner" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#312E4A" />
            <stop offset="100%" stopColor="#111827" />
          </linearGradient>
        </defs>
        <path
          d="M32 7L51 14V31C51 44.2 42.6 52.8 32 57C21.4 52.8 13 44.2 13 31V14L32 7Z"
          fill="url(#platFrame)"
          stroke="#1F2937"
          strokeWidth="2"
        />
        <path
          d="M32 12L46 17.5V31C46 41 39.5 47.8 32 51.3C24.5 47.8 18 41 18 31V17.5L32 12Z"
          fill="url(#platInner)"
          stroke="#A855F7"
          strokeWidth="1.8"
        />
        <path
          d="M32 18.5L35.8 27L45 28L38.2 34.4L39.9 43.5L32 39.1L24.1 43.5L25.8 34.4L19 28L28.2 27L32 18.5Z"
          fill="#F3F4F6"
          stroke="#6B7280"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  // Elite Seller (Blue/Purple Ribbon + Diamond Gem)
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="eliteRibbon" x1="18" y1="6" x2="46" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id="eliteMedallion" x1="16" y1="20" x2="48" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0E7FF" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>
        <linearGradient id="eliteGem" x1="22" y1="27" x2="42" y2="49" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>
      </defs>
      {/* Top ribbon */}
      <rect x="17" y="7" width="30" height="8" rx="4" fill="#E0E7FF" stroke="#818CF8" strokeWidth="1.5" />
      <path d="M21 15H43L39 24H25L21 15Z" fill="url(#eliteRibbon)" />
      {/* Hex/Shield Medallion */}
      <path
        d="M32 20L48 27.5V43.5L32 56L16 43.5V27.5L32 20Z"
        fill="url(#eliteMedallion)"
        stroke="#4F46E5"
        strokeWidth="2"
      />
      {/* Faceted Diamond */}
      <path
        d="M25.5 29.5H38.5L43 35.5L32 47.5L21 35.5L25.5 29.5Z"
        fill="url(#eliteGem)"
        stroke="#C7D2FE"
        strokeWidth="1.4"
      />
      <path d="M21 35.5H43M25.5 29.5L28 35.5L32 47.5M38.5 29.5L36 35.5L32 47.5" stroke="#BFDBFE" strokeOpacity="0.65" strokeWidth="1" />
    </svg>
  );
};

interface UserGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UserGuideModal: React.FC<UserGuideModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Panduan Pengguna
              </h2>
              <p className="text-xs text-neutral-400">
                Tingkatan Lencana & Reputasi Seller GeckoHub.Id
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 rounded-full bg-neutral-900 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content: Semua Lencana/Badge */}
        <div className="p-5 sm:p-6 space-y-3 max-h-[75vh] overflow-y-auto">
          <div className="divide-y divide-neutral-800/80 bg-neutral-950/70 rounded-2xl border border-neutral-800 px-4">
            {SELLER_BADGE_TIERS.map((tier) => (
              <div key={tier.id} className="py-4 flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center shrink-0 shadow-inner">
                  <SellerBadgeEmblem tierId={tier.id} className="w-12 h-12" />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-white leading-tight">
                    {tier.name}
                  </h3>
                  <div>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${tier.pillClass}`}
                    >
                      {tier.categoryTag}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400 leading-relaxed flex items-center gap-1.5">
                    <span>{tier.requirementText}</span>
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0 hidden sm:inline" />
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              onClick={onClose}
              className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs transition-colors cursor-pointer"
            >
              Tutup Panduan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
