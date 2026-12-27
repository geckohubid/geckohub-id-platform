import React, { useState, useEffect } from 'react';
import { GeckoItem, SellerInfo } from '../types/gecko';
import { Clock, ShieldCheck, History, ArrowUpRight, Flame, MapPin, Trash2, Share2, Check } from 'lucide-react';
import { useServerNow } from '../utils/serverTime';
import {
  AuctionFinalStatusCode,
  getAuctionRemainingMs,
  isAuctionListingEnded
} from '../utils/auctionUtils';

interface LiveAuctionCardProps {
  gecko: GeckoItem;
  onBid: (geckoId: string, amount: number, bidderName: string) => void;
  onBuyItNow: (gecko: GeckoItem) => void;
  onSelectDetail: (gecko: GeckoItem) => void;
  onSelectBreeder?: (seller: SellerInfo) => void;
  onSelectWinner?: (winnerHandle: string) => void;
  onDeleteBid?: (geckoId: string, bidId: string) => void;
  onSimulateUrgency?: (geckoId: string) => void;
  onShare?: (gecko: GeckoItem) => void;
  currentBidderName?: string;
  isOwner?: boolean;
  serverNowMs?: number;
  finalStatus?: AuctionFinalStatusCode;
}

export const LiveAuctionCard: React.FC<LiveAuctionCardProps> = React.memo(({
  gecko,
  onBid,
  onBuyItNow,
  onSelectDetail,
  onSelectBreeder,
  onSelectWinner,
  onDeleteBid,
  onShare,
  currentBidderName,
  isOwner = false,
  serverNowMs: externalServerNowMs,
  finalStatus
}) => {
  const isInitiallyEnded =
    gecko.auctionDetails?.status === 'ended' ||
    isAuctionListingEnded(gecko, externalServerNowMs ?? Date.now());
  const localServerNowMs = useServerNow(
    1000,
    externalServerNowMs === undefined && !isInitiallyEnded
  );
  const serverNowMs = externalServerNowMs ?? localServerNowMs;

  const [showHistory, setShowHistory] = useState(false);
  const [customBidAmount, setCustomBidAmount] = useState<number>(0);
  const [copiedShare, setCopiedShare] = useState(false);

  const handleShareClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onShare?.(gecko);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1800);
  };

  const auction = gecko.auctionDetails;
  const currentBid = auction?.currentBid || gecko.price;
  const openBid = auction?.openBid || gecko.price;
  const nextMinBid = currentBid + (auction?.nextBid || 50000);

  useEffect(() => {
    setCustomBidAmount(nextMinBid);
  }, [nextMinBid]);

  const isEnded = isAuctionListingEnded(gecko, serverNowMs);
  const remainingMs = getAuctionRemainingMs(gecko, serverNowMs);
  const totalSeconds = Math.floor(remainingMs / 1000);
  const timeLeft = {
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    totalSeconds
  };

  const binPrice = auction?.buyItNow;

  const handlePlaceBid = (amount: number) => {
    if (isOwner || isEnded) return;
    const finalAmount = binPrice ? Math.min(amount, binPrice) : amount;
    if (finalAmount < nextMinBid && !(binPrice && finalAmount === binPrice)) return;
    onBid(gecko.id, finalAmount, currentBidderName || 'Kolektor_Gecko');
  };

  const isLastHour = !isEnded && timeLeft.totalSeconds > 0 && timeLeft.totalSeconds <= 3600; // <= 1 hour
  const isSniperZone = !isEnded && timeLeft.totalSeconds > 0 && timeLeft.totalSeconds <= 60; // under 1 min

  const resolvedFinalStatus: AuctionFinalStatusCode =
    finalStatus ||
    (auction?.bids && auction.bids.length > 0 && auction.highestBidder && !auction.highestBidder.toLowerCase().includes('belum ada')
      ? 'MENUNGGU PEMBAYARAN'
      : 'TIDAK TERJUAL');

  const finalStatusBadgeClass =
    resolvedFinalStatus === 'TERJUAL'
      ? 'bg-red-600 text-white border border-red-400/70'
      : resolvedFinalStatus === 'MENUNGGU PEMBAYARAN'
      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
      : 'bg-neutral-800/95 text-neutral-300 border border-neutral-600';

  return (
    <div className={`gh-card-cv group bg-neutral-900 border rounded-xl overflow-hidden transition-colors flex flex-col ${
      isSniperZone 
        ? 'border-rose-500 shadow-[0_0_25px_rgba(244,63,94,0.35)] ring-2 ring-rose-500/80 animate-pulse' 
        : 'border-neutral-800 hover:border-emerald-600/60'
    }`}>
      {/* Image Container with 4:3 Aspect Ratio and Badges */}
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

        {/* Floating Countdown Bar */}
        <div className={`absolute top-3 left-3 px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 ${
          isEnded
            ? 'bg-neutral-950/95 text-neutral-400 border border-neutral-700'
            : isLastHour
            ? 'bg-neutral-950/95 text-red-500 border border-red-500/70'
            : 'bg-neutral-950/90 text-white border border-neutral-700'
        }`}>
          <Clock className={`w-3.5 h-3.5 ${isEnded ? 'text-neutral-400' : isLastHour ? 'text-red-500' : 'text-white'}`} />
          <span className={`font-mono tabular-nums font-bold ${isEnded ? 'text-neutral-400' : isLastHour ? 'text-red-500' : 'text-white'}`}>
            {String(timeLeft.hours).padStart(2, '0')}:{String(timeLeft.minutes).padStart(2, '0')}:{String(timeLeft.seconds).padStart(2, '0')}
          </span>
        </div>

        {/* Ended Status Badge (sembunyikan MENUNGGU PEMBAYARAN di foto) */}
        {isEnded && resolvedFinalStatus !== 'MENUNGGU PEMBAYARAN' && (
          <div className={`absolute top-3 right-3 px-2.5 py-1 rounded-md text-[10px] font-extrabold tracking-wider uppercase shadow-md pointer-events-none select-none ${finalStatusBadgeClass}`}>
            {resolvedFinalStatus}
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Metadata: Lokasi Breeder & Badge Lelang + Share */}
          <div className="flex items-center justify-between gap-1.5 text-xs text-emerald-400 mb-1.5 font-medium">
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{gecko.seller.location || gecko.location || 'Indonesia'}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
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
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-yellow-400/15 text-yellow-400 border border-yellow-400/40 flex items-center gap-1 shrink-0 whitespace-nowrap">
                <span>Lelang Live</span>
              </span>
            </div>
          </div>

          {/* Title */}
          <h3 
            onClick={() => onSelectDetail(gecko)}
            className="text-base font-bold text-white hover:text-emerald-400 transition-colors line-clamp-2 cursor-pointer mb-2"
          >
            {gecko.name}
          </h3>

          <p className="text-xs text-neutral-400 line-clamp-1 mb-2">
            <span className="text-neutral-500 font-medium">Lineage:</span> {gecko.parents}
          </p>

          {/* Clickable Breeder Row */}
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-3 gap-2">
            <div className="flex items-center gap-1.5 truncate">
              <span className="text-neutral-500 font-medium shrink-0">Breeder:</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectBreeder?.(gecko.seller);
                }}
                className="text-neutral-200 hover:text-emerald-400 font-medium transition-colors truncate flex items-center gap-1 cursor-pointer group/brd"
                title="Lihat profil & statistik breeder"
              >
                <span className="underline decoration-neutral-700 underline-offset-2 group-hover/brd:decoration-emerald-400 truncate">
                  {gecko.seller.farmName}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Auction Price Box */}
        <div className="bg-neutral-950/70 border border-neutral-800 rounded-lg p-3 my-2">
          <div className="flex items-end justify-between mb-1.5 gap-2">
            <div>
              <span className="text-[11px] text-neutral-400 block">Bid Tertinggi Saat Ini</span>
              <span className="text-xl font-bold text-emerald-400 font-mono tabular-nums">
                Rp {currentBid.toLocaleString('id-ID')}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-neutral-400 block">Open Bid</span>
              <span className="text-xs text-neutral-200 font-mono tabular-nums font-semibold">
                Rp {openBid.toLocaleString('id-ID')}
              </span>
              <span className="text-[10px] text-neutral-500 font-mono tabular-nums block mt-0.5">
                KB +Rp {(auction?.nextBid || 50000).toLocaleString('id-ID')}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-neutral-400 pt-1.5 border-t border-neutral-850 gap-2">
            {(() => {
              const cleanHighest = (auction?.highestBidder || 'Belum ada').trim().replace(/^@+/, '');
              const hasRealBidder = Boolean(cleanHighest && !cleanHighest.toLowerCase().includes('belum ada'));
              const canClickHighest = Boolean(
                isOwner &&
                onSelectWinner &&
                hasRealBidder
              );
              return canClickHighest ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectWinner!(cleanHighest);
                  }}
                  className="font-semibold text-emerald-400 hover:text-emerald-300 underline decoration-emerald-500/50 cursor-pointer flex items-center gap-1 min-w-0 truncate"
                  title="Klik untuk melihat profil breeder / user"
                >
                  <span className="truncate">@{cleanHighest}</span>
                  <ArrowUpRight className="w-3 h-3 shrink-0" />
                </button>
              ) : (
                <span className="font-semibold text-neutral-200 min-w-0 truncate">
                  {hasRealBidder ? `@${cleanHighest}` : 'Belum ada penawar'}
                </span>
              );
            })()}
            {(() => {
              const bidsList = auction?.bids || [];
              const cleanHighest = (auction?.highestBidder || 'Belum ada').trim().replace(/^@+/, '');
              const hasRealBidder = Boolean(cleanHighest && !cleanHighest.toLowerCase().includes('belum ada'));
              const targetBid =
                bidsList.length > 0
                  ? bidsList.reduce((best, curr) => (!best || curr.amount >= best.amount ? curr : best), bidsList[0])
                  : undefined;
              if (!isOwner || !onDeleteBid || !hasRealBidder || !targetBid) return null;
              return (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteBid(gecko.id, targetBid.id);
                  }}
                  className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0 shadow-sm"
                  title="Hapus bid"
                  aria-label="Hapus bid"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Hapus</span>
                </button>
              );
            })()}
            <button
              type="button"
              onClick={() => setShowHistory(!showHistory)}
              className="text-neutral-400 hover:text-emerald-400 transition-colors flex items-center gap-1 text-[11px] cursor-pointer shrink-0"
            >
              <History className="w-3.5 h-3.5" />
              <span>{auction?.bids.length || 0} Bid</span>
            </button>
          </div>

          {/* Bid History Drawer toggle */}
          {showHistory && (
            <div className="mt-2.5 pt-2 border-t border-neutral-800 space-y-1.5 max-h-32 overflow-y-auto pr-1">
              {auction?.bids && auction.bids.length > 0 ? (
                auction.bids.slice().reverse().map((b) => {
                  const cleanBidder = b.bidder.trim().replace(/^@+/, '');
                  const canClickBidder = Boolean(
                    isOwner &&
                    onSelectWinner &&
                    cleanBidder &&
                    !cleanBidder.toLowerCase().includes('belum ada')
                  );
                  return (
                    <div key={b.id} className="flex justify-between items-center gap-2 text-[11px] text-neutral-300">
                      <div className="min-w-0 truncate">
                        {canClickBidder ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectWinner!(cleanBidder);
                            }}
                            className="font-medium text-emerald-300 hover:text-emerald-200 underline decoration-emerald-500/50 cursor-pointer truncate"
                            title="Klik untuk melihat profil breeder / user"
                          >
                            @{cleanBidder}
                          </button>
                        ) : (
                          <span className="font-medium text-neutral-200 truncate">@{cleanBidder}</span>
                        )}
                      </div>
                      <span className="text-neutral-500 text-[10px] shrink-0">{b.time}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono font-semibold text-emerald-300 tabular-nums">
                          Rp {b.amount.toLocaleString('id-ID')}
                        </span>
                        {isOwner && onDeleteBid && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteBid(gecko.id, b.id);
                            }}
                            className="p-1 rounded bg-red-600 hover:bg-red-500 text-white transition-colors cursor-pointer"
                            title="Hapus bid"
                            aria-label="Hapus bid"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-[11px] text-neutral-500 text-center py-1">Belum ada bid tercatat.</p>
              )}
            </div>
          )}
        </div>

        {/* Action / Bidding Form */}
        <div className="space-y-2 mt-2">
          {isEnded ? (() => {
            const cleanWinnerHandle = (auction?.winner || auction?.highestBidder || '').trim().replace(/^@+/, '');
            const hasRealWinner = Boolean(
              auction?.bids &&
              auction.bids.length > 0 &&
              cleanWinnerHandle &&
              !cleanWinnerHandle.toLowerCase().includes('belum ada')
            );
            const openWinner = (e: React.MouseEvent) => {
              e.stopPropagation();
              if (!cleanWinnerHandle || !hasRealWinner) return;
              if (onSelectWinner) {
                onSelectWinner(cleanWinnerHandle);
              } else {
                onSelectDetail(gecko);
              }
            };
            return (
              <div className="p-3 bg-neutral-950/85 rounded-xl border border-emerald-500/40 text-center text-xs text-neutral-300 font-medium space-y-2">
                <div className="flex items-center justify-center">
                  <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide uppercase ${finalStatusBadgeClass}`}>
                    {resolvedFinalStatus}
                  </span>
                </div>
                {hasRealWinner ? (
                  <div className="font-bold text-emerald-300">
                    · Pemenang:{' '}
                    <button
                      type="button"
                      onClick={openWinner}
                      className="font-extrabold text-emerald-200 hover:text-white underline decoration-emerald-400/70 cursor-pointer"
                      title="Klik untuk melihat profil pemenang lelang"
                    >
                      @{cleanWinnerHandle}
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-neutral-400 leading-relaxed font-normal">
                    Lelang berakhir tanpa penawaran valid.
                  </p>
                )}
              </div>
            );
          })() : isOwner ? (
            <div className="py-2.5 px-3 bg-neutral-950/80 rounded-lg text-center text-xs text-emerald-400 font-medium border border-emerald-500/25 flex items-center justify-center gap-1.5">
              <span>Lelang Milik Anda (Bid dinonaktifkan)</span>
            </div>
          ) : (
            <>
              {/* Eye-catching Urgency Alert Bar when < 1 minute */}
              {isSniperZone && (
                <div className="bg-rose-500/20 border border-rose-500/60 rounded-lg p-2 text-center text-xs text-rose-300 font-extrabold flex items-center justify-center gap-1.5 animate-pulse">
                  <Flame className="w-4 h-4 text-rose-400" />
                  <span>WAKTU TERSISA &lt; 1 MENIT! Buruan Bid Sekarang!</span>
                </div>
              )}

              {/* Quick Bid Increment Buttons in Green Themes (tidak melebihi BIN) */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => handlePlaceBid(binPrice ? Math.min(nextMinBid, binPrice) : nextMinBid)}
                  disabled={Boolean(binPrice && currentBid >= binPrice) || isEnded}
                  className="py-2 px-2 bg-emerald-950/60 hover:bg-emerald-900/80 active:scale-95 text-emerald-300 rounded text-xs font-semibold font-mono tabular-nums transition-all border border-emerald-800/80 cursor-pointer text-center disabled:opacity-40"
                >
                  +Rp {(nextMinBid - currentBid) / 1000}k
                </button>
                <button
                  onClick={() => handlePlaceBid(binPrice ? Math.min(currentBid + 100000, binPrice) : currentBid + 100000)}
                  disabled={Boolean(binPrice && currentBid >= binPrice) || isEnded}
                  className="py-2 px-2 bg-emerald-950/60 hover:bg-emerald-900/80 active:scale-95 text-emerald-300 rounded text-xs font-semibold font-mono tabular-nums transition-all border border-emerald-800/80 cursor-pointer text-center disabled:opacity-40"
                >
                  +Rp 100k
                </button>
                {auction?.buyItNow ? (
                  <button
                    onClick={() => onBuyItNow(gecko)}
                    disabled={Boolean(binPrice && currentBid >= binPrice) || isEnded}
                    className="py-2 px-2 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white rounded text-xs font-bold transition-all shadow-sm cursor-pointer text-center disabled:opacity-40"
                  >
                    BIN (Rp{' '}
                    {auction.buyItNow < 1000000
                      ? `${Math.round(auction.buyItNow / 1000)}k`
                      : `${(auction.buyItNow / 1000000).toFixed(1)}Jt`}
                    )
                  </button>
                ) : (
                  <button
                    onClick={() => handlePlaceBid(currentBid + 250000)}
                    disabled={isEnded}
                    className="py-2 px-2 bg-emerald-950/60 hover:bg-emerald-900/80 active:scale-95 text-emerald-300 rounded text-xs font-semibold font-mono tabular-nums transition-all border border-emerald-800/80 cursor-pointer text-center disabled:opacity-40"
                  >
                    +Rp 250k
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
});

