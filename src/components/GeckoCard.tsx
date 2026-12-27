import React, { useState } from 'react';
import { GeckoItem, SellerInfo, isGeckoSold } from '../types/gecko';
import { ArrowRight, Check, MapPin, Share2 } from 'lucide-react';

interface GeckoCardProps {
  gecko: GeckoItem;
  onAddToCart: (gecko: GeckoItem) => void;
  onBuyNow: (gecko: GeckoItem) => void;
  onSelectDetail: (gecko: GeckoItem) => void;
  onSelectBreeder?: (seller: SellerInfo) => void;
  onShare?: (gecko: GeckoItem) => void;
  isInCart?: boolean;
}

export const GeckoCard: React.FC<GeckoCardProps> = React.memo(({
  gecko,
  onAddToCart,
  onBuyNow,
  onSelectDetail,
  onSelectBreeder,
  onShare,
  isInCart = false,
}) => {
  const isSold = gecko.type === 'marketplace' && isGeckoSold(gecko);
  const [copiedShare, setCopiedShare] = useState(false);

  const handleShareClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onShare) {
      onShare(gecko);
    }
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1800);
  };

  return (
    <div className="gh-card-cv group bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden hover:border-emerald-600/60 hover:-translate-y-0.5 transition-[transform,border-color] duration-200 flex flex-col">
      {/* 4:3 Image Showcase Container */}
      <div 
        onClick={() => onSelectDetail(gecko)}
        className="relative aspect-4/3 w-full bg-neutral-950 overflow-hidden cursor-pointer"
      >
        {gecko.image && gecko.image.trim() ? (
          <img
            src={gecko.image}
            alt={gecko.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-neutral-500">
            Tidak ada foto
          </div>
        )}

        {/* Species Tag */}
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-neutral-950/90 border border-neutral-700 text-xs text-neutral-200">
          {gecko.species}
        </div>

        {/* Terjual Badge (Pojok Kanan Atas Foto Produk) */}
        {isSold && (
          <div
            className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-red-600 text-white text-xs font-extrabold tracking-wider uppercase shadow-md border border-red-400/60 pointer-events-none select-none z-10"
          >
            Terjual
          </div>
        )}
      </div>

      {/* Card Content */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Metadata: Lokasi Breeder & Marketplace Badge + Share di bawahnya */}
          <div className="flex items-start justify-between gap-1.5 text-xs text-emerald-400 mb-1.5 font-medium">
            <div className="flex items-center gap-1.5 min-w-0 pt-0.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{gecko.seller.location || gecko.location || 'Indonesia'}</span>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 whitespace-nowrap">
                Marketplace
              </span>
              <button
                type="button"
                onClick={handleShareClick}
                title="Bagikan link"
                aria-label="Bagikan link"
                className="px-2 py-0.5 rounded bg-white dark:bg-neutral-800 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 border border-slate-200 dark:border-neutral-700 hover:border-emerald-300 dark:hover:border-emerald-500/50 text-slate-700 dark:text-neutral-300 hover:text-emerald-700 dark:hover:text-emerald-300 text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                {copiedShare ? <Check className="w-3 h-3 text-emerald-400" /> : <Share2 className="w-3 h-3" />}
                <span>{copiedShare ? 'Tersalin' : 'Bagikan'}</span>
              </button>
            </div>
          </div>

          {/* Title */}
          <h3 
            onClick={() => onSelectDetail(gecko)}
            className="text-base font-bold text-white hover:text-emerald-400 transition-colors line-clamp-2 cursor-pointer mb-2"
          >
            {gecko.name}
          </h3>

          {/* Morph & Bloodline */}
          <p className="text-xs text-neutral-400 line-clamp-1 mb-2">
            <span className="text-neutral-500 font-medium">Morph:</span> {gecko.morph}
          </p>

          {/* Clickable Breeder Row with Verified Badge */}
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-4 gap-2">
            <div className="flex items-center gap-1.5 truncate">
              <span className="text-neutral-500 font-medium shrink-0">Breeder:</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectBreeder?.(gecko.seller);
                }}
                className="text-neutral-200 hover:text-emerald-400 font-medium transition-colors truncate flex items-center gap-1 cursor-pointer group/brd"
                title="Klik untuk melihat statistik & profil breeder"
              >
                <span className="underline decoration-neutral-700 underline-offset-2 group-hover/brd:decoration-emerald-400 truncate">
                  {gecko.seller.farmName}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div>
          {/* Price */}
          <div className="flex items-baseline justify-between mb-3 pt-2 border-t border-neutral-800">
            <div>
              <span className="text-[11px] text-neutral-400 block">Harga</span>
              <div className="text-xl font-bold text-white font-mono tabular-nums">
                Rp {gecko.price.toLocaleString('id-ID')}
              </div>
            </div>
          </div>

          {/* Action Buttons with all green styling */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isSold}
              onClick={() => {
                if (isSold) return;
                onAddToCart(gecko);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all ${
                isSold
                  ? 'bg-emerald-950/25 border-emerald-800/40 text-emerald-300/40 cursor-not-allowed pointer-events-none opacity-55'
                  : isInCart
                    ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300 cursor-pointer'
                    : 'bg-emerald-950/40 border-emerald-700/60 text-emerald-300 hover:bg-emerald-900/60 hover:border-emerald-500 hover:text-white cursor-pointer'
              }`}
            >
              {isInCart && !isSold ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Di Keranjang</span>
                </>
              ) : (
                <span>+ Keranjang</span>
              )}
            </button>

            <button
              type="button"
              disabled={isSold}
              onClick={() => {
                if (isSold) return;
                onBuyNow(gecko);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 shadow-sm ${
                isSold
                  ? 'bg-emerald-500/35 text-neutral-950/60 cursor-not-allowed pointer-events-none opacity-55'
                  : 'bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-neutral-950 cursor-pointer'
              }`}
            >
              <span>Beli Sekarang</span>
              <ArrowRight className="w-3.5 h-3.5 text-neutral-950" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
