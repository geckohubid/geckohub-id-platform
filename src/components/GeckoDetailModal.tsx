import React, { useState, useRef, useEffect } from 'react';
import { GeckoItem, SellerInfo, ProductStatusCode, isGeckoSold } from '../types/gecko';
import { UserAccount } from '../types/user';
import { 
  X, 
  ShieldCheck, 
  MapPin, 
  CheckCircle, 
  MessageSquare, 
  ArrowUpRight, 
  Award,
  Zap,
  Plus,
  Minus,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Send,
  CornerDownRight,
  Search,
  Check,
  Bell,
  BellRing,
  Settings,
  Share2,
  Edit3,
  Trash2
} from 'lucide-react';
import { InvoiceModal } from './InvoiceModal';
import { 
  getOrCreatePersistentOrderId, 
  getOrCreateAccountInvoiceId,
  generateNewAuctionInvoiceId,
  fetchRekberFeeFromServer,
  getAllRekberTransactions,
  saveRekberTransaction,
  saveActiveRekberTransaction, 
  RekberTransaction 
} from '../utils/rekberStorage';
import { calculateRekberPaymentTotals } from '../utils/rekberPricing';
import { resolveUserId } from '../utils/transactionMonitoring';
import { useServerNow } from '../utils/serverTime';
import {
  deriveAuctionFinalStatus,
  hasValidAuctionBid,
  isAuctionListingEnded
} from '../utils/auctionUtils';

interface AuctionCommentReply {
  id: string;
  author: string;
  role?: string;
  text: string;
  time: string;
}

interface AuctionComment {
  id: string;
  author: string;
  role?: string;
  text: string;
  time: string;
  replies: AuctionCommentReply[];
}

interface GeckoDetailModalProps {
  gecko: GeckoItem | null;
  onClose: () => void;
  onAddToCart: (gecko: GeckoItem) => void;
  onBuyNow: (gecko: GeckoItem) => void;
  onBid?: (geckoId: string, amount: number, bidderName: string) => void;
  onBuyItNowAuction?: (gecko: GeckoItem) => void;
  onSelectBreeder?: (seller: SellerInfo) => void;
  onSelectWinner?: (winnerHandle: string) => void;
  currentBidderName?: string;
  isOwner?: boolean;
  currentBreeder?: SellerInfo | null;
  users?: UserAccount[];
  onToggleGeckoSoldStatus?: (
    gecko: GeckoItem,
    targetStatus: ProductStatusCode,
    note?: string
  ) => Promise<{ success: boolean; error?: string }>;
  onBumpAuction?: (geckoId: string) => void;
  isWatchedAuction?: boolean;
  isWatchLoading?: boolean;
  onToggleWatchAuction?: (gecko: GeckoItem) => void;
  onOpenWatchSettings?: () => void;
  onShare?: (gecko: GeckoItem) => void;
  onEditListing?: (geckoId: string, updates: { name: string; morph: string; price: number; description: string }) => void;
  onDeleteListing?: (geckoId: string) => void;
}

export const GeckoDetailModal: React.FC<GeckoDetailModalProps> = ({
  gecko,
  onClose,
  onAddToCart,
  onBuyNow,
  onBid,
  onBuyItNowAuction,
  onSelectBreeder,
  onSelectWinner,
  currentBidderName,
  isOwner = false,
  currentBreeder = null,
  users = [],
  onToggleGeckoSoldStatus,
  onBumpAuction,
  isWatchedAuction = false,
  isWatchLoading = false,
  onToggleWatchAuction,
  onOpenWatchSettings,
  onShare,
  onEditListing,
  onDeleteListing
}) => {
  const [selectedImage, setSelectedImage] = useState(gecko?.image || '');
  const [copiedShare, setCopiedShare] = useState(false);
  const [isEditingListing, setIsEditingListing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editMorph, setEditMorph] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isTogglingSold, setIsTogglingSold] = useState(false);
  const marketplaceDraftOrderIdRef = useRef<string>(generateNewAuctionInvoiceId());

  const binPrice = gecko?.auctionDetails?.buyItNow;
  const currentBid = gecko?.auctionDetails?.currentBid || gecko?.price || 0;
  const stepKb = gecko?.auctionDetails?.nextBid || 50000;

  // quickBidInput disesuaikan dari Buy It Now (BIN), tidak boleh melebihi BIN
  const [quickBidInput, setQuickBidInput] = useState<number>(() => {
    if (!gecko?.auctionDetails) return 0;
    const initial = gecko.auctionDetails.currentBid + stepKb;
    return binPrice ? Math.min(initial, binPrice) : initial;
  });

  const nowTs = useServerNow(1000, Boolean(gecko && gecko.type === 'auction'));
  const [dynamicRekberFee, setDynamicRekberFee] = useState<number>(0);
  const [allRekberTxs, setAllRekberTxs] = useState<RekberTransaction[]>(() => getAllRekberTransactions());

  useEffect(() => {
    const syncTxs = () => setAllRekberTxs(getAllRekberTransactions());
    syncTxs();
    window.addEventListener('rekber_tx_updated', syncTxs);
    window.addEventListener('rekber_tx_deleted', syncTxs);
    return () => {
      window.removeEventListener('rekber_tx_updated', syncTxs);
      window.removeEventListener('rekber_tx_deleted', syncTxs);
    };
  }, [gecko?.id]);

  useEffect(() => {
    if (!gecko || gecko.type !== 'auction') return;
    const subtotalPrice = gecko.auctionDetails?.currentBid || gecko.price || 0;
    let cancelled = false;

    const loadFee = async () => {
      const result = await fetchRekberFeeFromServer(subtotalPrice);
      if (!cancelled && result) {
        setDynamicRekberFee(result.fee);
      }
    };

    loadFee();
    window.addEventListener('rekber_rates_updated', loadFee);
    return () => {
      cancelled = true;
      window.removeEventListener('rekber_rates_updated', loadFee);
    };
  }, [gecko?.id, gecko?.type, gecko?.price, gecko?.auctionDetails?.currentBid]);

  useEffect(() => {
    setSelectedImage(gecko?.image || '');
  }, [gecko?.id, gecko?.image]);

  useEffect(() => {
    if (!gecko?.auctionDetails) return;
    const initial = gecko.auctionDetails.currentBid + stepKb;
    setQuickBidInput(binPrice ? Math.min(initial, binPrice) : initial);
  }, [gecko?.id, currentBid, stepKb, binPrice]);

  const effectiveBidder = (currentBidderName || 'Kolektor_Gecko').replace(/^@+/, '');

  // Auction status: dinamis Lelang Selesai / Lelang Aktif berdasarkan waktu server
  const isAuctionEnded = Boolean(gecko?.type === 'auction' && isAuctionListingEnded(gecko, nowTs));
  const hasValidWinner = Boolean(gecko?.type === 'auction' && hasValidAuctionBid(gecko));
  const auctionFinalStatus =
    gecko?.type === 'auction' && isAuctionEnded
      ? deriveAuctionFinalStatus(gecko, allRekberTxs)
      : null;

  // Comments & Replies State for this Auction (Disimpan per gecko)
  const [comments, setComments] = useState<AuctionComment[]>(() => {
    if (!gecko) return [];
    try {
      const saved = localStorage.getItem(`geckohub_comments_${gecko.id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (c: AuctionComment) =>
              !(
                c.id === 'c-1' &&
                c.author === 'Kolektor_Gecko' &&
                c.text === 'Apakah gecko ini sudah pernah makan dubia ukuran medium Mas? Kondisi ekor aman?'
              )
          );
        }
      }
    } catch {}
    return [];
  });

  const [newCommentText, setNewCommentText] = useState('');
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const saveComments = (updated: AuctionComment[]) => {
    setComments(updated);
    if (!gecko) return;
    try {
      localStorage.setItem(`geckohub_comments_${gecko.id}`, JSON.stringify(updated));
    } catch {}
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;
    const nowTimeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
    const newRecord: AuctionComment = {
      id: `c-${Date.now()}`,
      author: effectiveBidder,
      role: isOwner ? 'Pemilik Lelang' : 'Kolektor',
      text: newCommentText.trim(),
      time: nowTimeStr,
      replies: []
    };
    saveComments([newRecord, ...comments]);
    setNewCommentText('');
  };

  const handleAddReply = (commentId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    const nowTimeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
    const newReply: AuctionCommentReply = {
      id: `r-${Date.now()}`,
      author: effectiveBidder,
      role: isOwner ? 'Pemilik Lelang' : 'Kolektor',
      text: replyText.trim(),
      time: nowTimeStr
    };
    const updated = comments.map(c => {
      if (c.id === commentId) {
        return {
          ...c,
          replies: [...c.replies, newReply]
        };
      }
      return c;
    });
    saveComments(updated);
    setReplyText('');
    setReplyingToId(null);
  };

  // Image Zoom Lightbox State
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);

  // Informasi Penerima & Cek Ongkir states (Dinamis per input user)
  const [recipientName, setRecipientName] = useState(() => {
    try {
      const u = localStorage.getItem('geckohub_current_user');
      if (u) return JSON.parse(u).name || '';
    } catch {}
    return '';
  });
  const [recipientPhone, setRecipientPhone] = useState(() => {
    try {
      const u = localStorage.getItem('geckohub_current_user');
      if (u) return JSON.parse(u).phone || '';
    } catch {}
    return '';
  });
  const [recipientAddress, setRecipientAddress] = useState('');
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [invoiceTx, setInvoiceTx] = useState<RekberTransaction | undefined>(undefined);

  if (!gecko) return null;

  const allImages = [gecko.image, ...(gecko.secondaryImages || [])].filter(
    (img): img is string => Boolean(img && img.trim())
  );

  const handleDecreaseBid = () => {
    setQuickBidInput(prev => {
      const minAllowed = currentBid + stepKb;
      const nextVal = prev - stepKb;
      if (binPrice && minAllowed > binPrice) return binPrice;
      return Math.max(minAllowed, nextVal);
    });
  };

  const handleIncreaseBid = () => {
    setQuickBidInput(prev => {
      const nextVal = prev + stepKb;
      // Jumlah ajukan bid disesuaikan dari BIN, tidak boleh melebihi angka BIN Langsung
      if (binPrice && nextVal > binPrice) {
        return binPrice;
      }
      return nextVal;
    });
  };

  const handleWhatsApp = () => {
    const text = encodeURIComponent(
      `Halo Mas ${gecko.seller.name} (${gecko.seller.farmName}), saya berminat dengan gecko *${gecko.name}* (ID: ${gecko.id}) seharga Rp ${gecko.price.toLocaleString('id-ID')} yang terdaftar di GeckoHub.Id. Apakah masih available?`
    );
    window.open(`https://wa.me/62${gecko.seller.phone.replace(/^0/, '')}?text=${text}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div 
        className="relative w-full max-w-4xl lg:max-w-5xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Tutup Detail"
          className="absolute top-4 right-4 z-10 p-2 rounded-full bg-neutral-950/80 text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left Column: Image Gallery & Previews */}
          <div className="px-4 pt-4 pb-2.5 sm:px-5 sm:pt-5 sm:pb-3 bg-neutral-950 flex flex-col justify-between border-b md:border-b-0 md:border-r border-neutral-800">
            <div>
              <div 
                onClick={() => { setZoomLevel(1); setIsZoomOpen(true); }}
                className={`relative aspect-4/3 rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800 ${allImages.length > 1 ? 'mb-3' : ''} cursor-zoom-in group/img`}
                title="Klik untuk memperbesar foto gecko"
              >
                {selectedImage && selectedImage.trim() ? (
                  <img
                    src={selectedImage}
                    alt={gecko.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-neutral-500">
                    Tidak ada foto
                  </div>
                )}
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-neutral-950/80 text-xs font-medium text-neutral-200 backdrop-blur-md">
                  {gecko.species}
                </div>
                <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-neutral-950/80 text-neutral-300 text-[11px] font-semibold backdrop-blur-md flex items-center gap-1.5 opacity-90 group-hover/img:opacity-100 transition-opacity">
                  <ZoomIn className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Zoom Foto</span>
                </div>
              </div>

              {/* Thumbnails */}
              {allImages.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {allImages.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedImage(img)}
                      className={`relative w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                        selectedImage === img ? 'border-emerald-400 scale-105' : 'border-neutral-800 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt="Thumbnail" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Specifications, Pedigree & Actions */}
          <div className="p-6 flex flex-col justify-between max-h-[85vh] overflow-y-auto">
            <div>
              {/* Header Info */}
              <div className="flex items-center justify-between gap-2 text-xs text-neutral-400 mb-2 flex-wrap">
                <span className="text-emerald-400 font-semibold">{gecko.morph}</span>
                {gecko.type === 'auction' ? (
                  <span className={`inline-flex items-center gap-1.5 font-bold shrink-0 ml-auto ${isAuctionEnded ? 'text-yellow-400' : 'text-emerald-400'}`}>
                    <span>{isAuctionEnded ? 'Lelang Selesai' : 'Lelang Aktif'}</span>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${isAuctionEnded ? 'bg-yellow-400' : 'bg-emerald-400 animate-pulse'}`} />
                  </span>
                ) : (
                  <span className="shrink-0 ml-auto">Marketplace</span>
                )}
              </div>

              <div className="flex items-start justify-between gap-3 mb-3">
                <h2 className="text-xl font-bold text-white leading-snug">
                  {gecko.name}
                </h2>
                {gecko.type !== 'auction' && (
                  <button
                    type="button"
                    onClick={() => {
                      onShare?.(gecko);
                      setCopiedShare(true);
                      setTimeout(() => setCopiedShare(false), 1800);
                    }}
                    aria-label="Bagikan link"
                    title="Bagikan link"
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 border border-slate-200 dark:border-neutral-700 hover:border-emerald-300 dark:hover:border-emerald-500/50 text-slate-700 dark:text-neutral-200 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 text-xs font-semibold"
                  >
                    {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedShare ? 'Tersalin' : 'Bagikan'}</span>
                  </button>
                )}
              </div>

              {gecko.type === 'auction' && (() => {
                const effectiveIsWatched = isWatchedAuction && !isAuctionEnded;
                return (
                  <div className="mb-3.5 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isWatchLoading || isAuctionEnded}
                      onClick={() => {
                        if (isAuctionEnded) return;
                        onToggleWatchAuction?.(gecko);
                      }}
                      className={`flex-1 flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
                        isAuctionEnded
                          ? 'bg-neutral-800 border-neutral-700 text-neutral-500 cursor-not-allowed opacity-70'
                          : effectiveIsWatched
                          ? 'bg-emerald-500/20 hover:bg-emerald-500/25 border-emerald-400/70 text-emerald-300 shadow-sm shadow-emerald-500/10 cursor-pointer disabled:opacity-60 active:scale-[0.99]'
                          : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-400 text-neutral-950 shadow-md shadow-emerald-500/20 cursor-pointer disabled:opacity-60 active:scale-[0.99]'
                      }`}
                    >
                      {effectiveIsWatched ? (
                        <BellRing className={`w-4 h-4 shrink-0 ${isAuctionEnded ? 'text-neutral-500' : 'text-emerald-300'}`} />
                      ) : (
                        <Bell className={`w-4 h-4 shrink-0 ${isAuctionEnded ? 'text-neutral-500' : 'text-neutral-950'}`} />
                      )}
                      <span>{effectiveIsWatched ? 'Sedang Dipantau' : 'Pantau Lelang'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onShare?.(gecko);
                        setCopiedShare(true);
                        setTimeout(() => setCopiedShare(false), 1800);
                      }}
                      title="Bagikan link"
                      aria-label="Bagikan link"
                      className="px-3 py-2.5 rounded-xl bg-white dark:bg-neutral-800 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 border border-slate-200 dark:border-neutral-700 hover:border-emerald-300 dark:hover:border-emerald-500/50 text-slate-700 dark:text-neutral-200 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer shrink-0 flex items-center justify-center gap-1.5 text-xs font-semibold"
                    >
                      {copiedShare ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
                      <span className="hidden sm:inline">{copiedShare ? 'Tersalin' : 'Bagikan'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenWatchSettings?.()}
                      title="Pengaturan Notif Lelang"
                      aria-label="Pengaturan Notif Lelang"
                      className="px-3 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 transition-colors cursor-pointer shrink-0 flex items-center justify-center"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  </div>
                );
              })()}

              {/* Price or Current Bid */}
              <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 mb-5">
                <span className="text-xs text-neutral-400 block mb-0.5">
                  {gecko.type === 'auction' ? 'Bid Tertinggi Saat Ini' : 'Harga Tetap'}
                </span>
                <div className="text-2xl font-black text-emerald-400 font-mono tabular-nums">
                  Rp {(gecko.auctionDetails?.currentBid || gecko.price).toLocaleString('id-ID')}
                </div>
                {gecko.type === 'auction' && gecko.auctionDetails?.buyItNow && (
                  <span className="text-xs text-neutral-400 mt-1 block">
                    Buy It Now (BIN): <strong className="text-emerald-400 font-mono">Rp {gecko.auctionDetails.buyItNow.toLocaleString('id-ID')}</strong>
                  </span>
                )}
                {gecko.type === 'auction' && !isAuctionEnded && gecko.auctionDetails?.highestBidder && (() => {
                  const cleanBidder = gecko.auctionDetails.highestBidder.trim().replace(/^@+/, '');
                  const canViewBidder = Boolean(
                    isOwner &&
                    cleanBidder &&
                    !cleanBidder.toLowerCase().includes('belum ada') &&
                    onSelectWinner
                  );
                  return (
                    <div className="mt-2 pt-2 border-t border-neutral-800/80 flex items-center justify-between text-xs">
                      <span className="text-neutral-400">
                        {isAuctionEnded ? 'Pemenang Lelang:' : 'Penawar Tertinggi:'}
                      </span>
                      {canViewBidder ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectWinner!(cleanBidder);
                          }}
                          className="font-bold text-emerald-400 hover:text-emerald-300 underline decoration-emerald-500/60 cursor-pointer flex items-center gap-1"
                          title="Klik untuk melihat profil breeder / user"
                        >
                          <span>@{cleanBidder}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="font-semibold text-neutral-200">
                          @{cleanBidder || 'Belum ada penawar'}
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Specs Table */}
              <div className="space-y-2.5 text-xs text-neutral-300 mb-5">
                <div className="flex justify-between py-1.5 border-b border-neutral-800">
                  <span className="text-neutral-500">Jenis Kelamin / Sex</span>
                  <span className="font-semibold text-white">{gecko.gender}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-800">
                  <span className="text-neutral-500">Berat Badan</span>
                  <span className="font-semibold text-white font-mono">{gecko.weight} Gram</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-800">
                  <span className="text-neutral-500">Estimasi Tanggal Menetas (DOB)</span>
                  <span className="font-semibold text-white">{gecko.dob}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-800">
                  <span className="text-neutral-500">Silsilah / Parents Lineage</span>
                  <span className="font-semibold text-neutral-200 text-right max-w-xs">{gecko.parents}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-800">
                  <span className="text-neutral-500">Pakan & Nutrisi</span>
                  <span className="font-semibold text-neutral-200 text-right max-w-xs">{gecko.diet}</span>
                </div>
              </div>

              {/* Description */}
              <div className="mb-6">
                <h4 className="text-xs font-bold text-neutral-400 mb-1">Deskripsi</h4>
                <p className="text-xs text-neutral-300 leading-relaxed text-justify whitespace-pre-line">
                  {gecko.description}
                </p>
              </div>
            </div>

            {/* Bottom Actions: Auction Modern Stepper + Ajukan Bid + BIN Langsung */}
            <div className="pt-4 border-t border-neutral-800 space-y-4">
              {gecko.type === 'auction' ? (
                <div className="space-y-3">
                  {/* Skenario 1A & 2: Lelang Selesai -> Tampilkan status akhir (MENUNGGU PEMBAYARAN / TIDAK TERJUAL / TERJUAL) & Pemenang */}
                  {isAuctionEnded ? (() => {
                    const rawWinnerHandle = gecko.auctionDetails?.winner || gecko.auctionDetails?.highestBidder || '';
                    const cleanWinnerHandle = rawWinnerHandle.trim().replace(/^@+/, '');
                    const hasRealWinner = Boolean(hasValidWinner && cleanWinnerHandle);
                    const statusBadgeClass =
                      auctionFinalStatus === 'TERJUAL'
                        ? 'bg-red-600 text-white border border-red-400/70'
                        : auctionFinalStatus === 'MENUNGGU PEMBAYARAN'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                        : 'bg-neutral-800 text-neutral-300 border border-neutral-600';
                    const openWinner = () => {
                      if (!cleanWinnerHandle || !hasRealWinner) return;
                      if (onSelectWinner) {
                        onClose();
                        onSelectWinner(cleanWinnerHandle);
                      } else if (onSelectBreeder) {
                        const clean = cleanWinnerHandle.toLowerCase();
                        const matched = users.find(u =>
                          (u.username && u.username.replace(/^@+/, '').toLowerCase() === clean) ||
                          (u.farmName && u.farmName.toLowerCase() === clean) ||
                          u.name.toLowerCase() === clean
                        );
                        onClose();
                        onSelectBreeder({
                          name: matched?.name || cleanWinnerHandle,
                          farmName: matched?.farmName || matched?.username || cleanWinnerHandle,
                          phone: matched?.phone || '-',
                          location: matched?.location || 'Indonesia',
                          rating: matched?.rating ?? 0,
                          dealsCount: matched?.dealsCount ?? 0,
                          joinDate: matched?.joinDate,
                          verified: Boolean(matched?.verified),
                          avatar: matched?.avatar,
                          specialty: matched?.notes || 'Pemenang Lelang GeckoHub',
                          bio: matched?.notes || 'Pemenang lelang terverifikasi di GeckoHub.Id.',
                          uniqueCode: matched?.uniqueCode
                        });
                      }
                    };
                    return (
                      <div className="p-3.5 bg-neutral-950/85 rounded-xl border border-emerald-500/40 text-center space-y-2.5">
                        {auctionFinalStatus && (
                          <div className="flex items-center justify-center">
                            <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide uppercase ${statusBadgeClass}`}>
                              {auctionFinalStatus}
                            </span>
                          </div>
                        )}
                        <div className="text-xs font-bold text-emerald-300">
                          · Pemenang:{' '}
                          {hasRealWinner ? (
                            <button
                              type="button"
                              onClick={openWinner}
                              className="underline decoration-emerald-400/70 text-emerald-200 hover:text-white cursor-pointer font-extrabold"
                              title="Klik untuk melihat profil pemenang lelang"
                            >
                              @{cleanWinnerHandle}
                            </button>
                          ) : (
                            <span>Belum ada penawar</span>
                          )}
                        </div>
                        {!hasRealWinner && (
                          <p className="text-[11px] text-neutral-400 leading-relaxed">
                            Lelang berakhir tanpa penawaran valid.
                          </p>
                        )}
                      </div>
                    );
                  })() : isOwner ? (
                    /* Skenario 1B: Pemilik/Pembuat Lelang Aktif -> Tombol Bid Disembunyikan */
                    <div className="p-3.5 bg-neutral-950/80 rounded-xl border border-emerald-500/30 text-center space-y-1">
                      <div className="text-xs font-bold text-emerald-400 flex items-center justify-center gap-1.5">
                        <span>Anda adalah Pembuat Lelang Ini,</span>
                      </div>
                      <p className="text-[11px] text-neutral-400 leading-relaxed">
                        Tombol pasang bid dan BIN disembunyikan untuk akun pembuat lelang.
                      </p>
                    </div>
                  ) : onBid ? (
                    /* Skenario 3: Peserta Lelang Aktif -> Bidding dengan Capping BIN */
                    <>
                      {/* Stepper Bid: Tombol -, Display Putih, Tombol + */}
                      <div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleDecreaseBid}
                            className="w-10 h-10 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white font-bold flex items-center justify-center text-lg active:scale-95 cursor-pointer border border-neutral-700 transition-colors shrink-0"
                            title="Kurangi Nominal Bid"
                          >
                            <Minus className="w-4 h-4" />
                          </button>

                          {/* Display Putih dengan Nominal Angka Hitam Tebal */}
                          <div className="flex-1 py-2 px-3 bg-white text-neutral-950 rounded-xl font-mono font-black text-center text-sm sm:text-base shadow-inner border border-neutral-200">
                            Rp {quickBidInput.toLocaleString('id-ID')}
                          </div>

                          <button
                            type="button"
                            onClick={handleIncreaseBid}
                            disabled={Boolean(binPrice && quickBidInput >= binPrice)}
                            className="w-10 h-10 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white font-bold flex items-center justify-center text-lg active:scale-95 cursor-pointer border border-neutral-700 transition-colors shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                            title={binPrice && quickBidInput >= binPrice ? "Tidak boleh melebihi angka BIN Langsung" : "Tambah Nominal Bid"}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Tombol Hijau: Ajukan Bid (tidak boleh melebihi BIN) */}
                      <button
                        type="button"
                        onClick={() => {
                          const finalBid = binPrice ? Math.min(quickBidInput, binPrice) : quickBidInput;
                          onBid(gecko.id, finalBid, effectiveBidder);
                          onClose();
                        }}
                        className="w-full py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 active:scale-98 text-neutral-950 font-bold rounded-xl text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
                      >
                        <span>Ajukan Bid</span>
                      </button>

                      {/* Tombol dengan Logo Petir: BIN Langsung (Langsung Menyelesaikan Lelang) */}
                      {gecko.auctionDetails?.buyItNow && (
                        <button
                          type="button"
                          onClick={() => {
                            if (onBuyItNowAuction) {
                              onBuyItNowAuction(gecko);
                            } else {
                              onBuyNow(gecko);
                              onClose();
                            }
                          }}
                          className="w-full py-2.5 px-4 bg-emerald-950/70 hover:bg-emerald-900/80 text-emerald-300 font-bold rounded-xl text-xs sm:text-sm border border-emerald-500/50 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm active:scale-98"
                        >
                          <Zap className="w-4 h-4 text-emerald-400 fill-emerald-400" />
                          <span>BIN Langsung</span>
                          <span className="font-mono text-emerald-300 text-xs font-semibold">
                            (Rp {gecko.auctionDetails.buyItNow.toLocaleString('id-ID')})
                          </span>
                        </button>
                      )}
                    </>
                  ) : null}
                </div>
              ) : null}

              {/* ========================================================
                  KOLOM KOMENTAR UNTUK LELANG (DIPINDAHKAN KE ATAS INFORMASI PENERIMA)
                  Hanya ditampilkan pada listing tipe Lelang (Auction)
                  ======================================================== */}
              {gecko.type === 'auction' && (
                <div className="pt-4 border-t border-neutral-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Kolom Komentar & Diskusi ({comments.length})</span>
                    </h4>
                  </div>

                  {/* Form Kirim Komentar Baru */}
                  <form onSubmit={handleAddComment} className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      placeholder="Tulis pertanyaan atau komentar lelang..."
                      className="flex-1 px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-neutral-950 font-bold rounded-xl text-xs flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                      title="Kirim Komentar"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Kirim</span>
                    </button>
                  </form>

                  {/* Daftar Komentar & Replies */}
                  <div className="space-y-3 pt-1 max-h-72 overflow-y-auto pr-1">
                    {comments.length > 0 ? (
                      comments.map((comment) => (
                        <div key={comment.id} className="p-3 bg-neutral-950/70 border border-neutral-800/80 rounded-xl space-y-2">
                          {/* Header Komentar: Avatar, Nama, Role, Waktu */}
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-white font-mono">@{comment.author}</span>
                              {comment.role === 'Pemilik Lelang' || comment.author.toLowerCase() === gecko.seller.farmName.toLowerCase() ? (
                                <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold border border-emerald-500/30">
                                  Pemilik Lelang
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.2 rounded bg-neutral-800 text-neutral-400 text-[9px]">
                                  {comment.role || 'Kolektor'}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-neutral-500">{comment.time}</span>
                          </div>

                          {/* Isi Komentar */}
                          <p className="text-xs text-neutral-200 leading-relaxed whitespace-pre-line">
                            {comment.text}
                          </p>

                          {/* Tombol Balas (Reply) */}
                          <div className="flex items-center gap-2 pt-1 border-t border-neutral-850">
                            <button
                              type="button"
                              onClick={() => {
                                if (replyingToId === comment.id) {
                                  setReplyingToId(null);
                                } else {
                                  setReplyingToId(comment.id);
                                  setReplyText('');
                                }
                              }}
                              className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-semibold cursor-pointer transition-colors"
                            >
                              <CornerDownRight className="w-3 h-3" />
                              <span>{replyingToId === comment.id ? 'Batal Balas' : 'Balas'}</span>
                            </button>
                            {comment.replies && comment.replies.length > 0 && (
                              <span className="text-[10px] text-neutral-500">
                                • {comment.replies.length} Balasan
                              </span>
                            )}
                          </div>

                          {/* Form Input Balasan (Reply Box) */}
                          {replyingToId === comment.id && (
                            <form onSubmit={(e) => handleAddReply(comment.id, e)} className="mt-2 pl-3 border-l-2 border-emerald-500/40 flex gap-1.5 animate-in fade-in">
                              <input
                                type="text"
                                required
                                autoFocus
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                placeholder={`Balas komentar @${comment.author}...`}
                                className="flex-1 px-2.5 py-1.5 bg-neutral-900 border border-neutral-700 rounded-lg text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                              />
                              <button
                                type="submit"
                                className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs cursor-pointer transition-colors shrink-0"
                              >
                                Kirim
                              </button>
                            </form>
                          )}

                          {/* Daftar Balasan (Nested Replies) */}
                          {comment.replies && comment.replies.length > 0 && (
                            <div className="mt-2 pl-3 border-l-2 border-emerald-500/30 space-y-2">
                              {comment.replies.map((reply) => (
                                <div key={reply.id} className="p-2 bg-neutral-900/80 rounded-lg border border-neutral-800 space-y-1">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-bold text-white font-mono">@{reply.author}</span>
                                      {reply.role === 'Pemilik Lelang' || reply.author.toLowerCase() === gecko.seller.farmName.toLowerCase() ? (
                                        <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold border border-emerald-500/30">
                                          Pemilik Lelang
                                        </span>
                                      ) : (
                                        <span className="px-1.5 py-0.2 rounded bg-neutral-800 text-neutral-400 text-[9px]">
                                          {reply.role || 'Kolektor'}
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-[10px] text-neutral-500">{reply.time}</span>
                                  </div>
                                  <p className="text-[11px] text-neutral-200 leading-relaxed whitespace-pre-line">
                                    {reply.text}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-neutral-500 text-center py-2">
                        Belum ada komentar lelang. Jadilah yang pertama berkomentar!
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* ========================================================
                  CHECKOUT & EKSPEDISI: DISESUAIKAN UNTUK LELANG VS MARKETPLACE
                  ======================================================== */}
              {(() => {
                const geckoSubtotal = gecko.type === 'auction' 
                  ? (gecko.auctionDetails?.currentBid || gecko.price)
                  : gecko.price;
                const shippingOngkir = 0;
                const rekberFeeLelang = dynamicRekberFee;
                const resolvedSellerId = resolveUserId(
                  undefined,
                  [gecko.seller?.uniqueCode, gecko.seller?.farmName, gecko.seller?.name, gecko.seller?.phone],
                  users
                ) || undefined;
                const resolvedBuyerId = resolveUserId(
                  undefined,
                  [
                    currentBreeder?.uniqueCode,
                    currentBreeder?.farmName,
                    currentBreeder?.name,
                    recipientName,
                    recipientPhone,
                    currentBidderName
                  ],
                  users
                ) || undefined;

                const handlePayViaRekber = async () => {
                  if (!isAuctionEnded || !hasValidWinner) return;
                  const freshFeeRes = await fetchRekberFeeFromServer(geckoSubtotal);
                  const authoritativeFee = freshFeeRes ? freshFeeRes.fee : rekberFeeLelang;
                  if (freshFeeRes) {
                    setDynamicRekberFee(freshFeeRes.fee);
                  }
                  const pricing = calculateRekberPaymentTotals({
                    subtotal: geckoSubtotal,
                    shippingFee: shippingOngkir,
                    rekberFee: authoritativeFee,
                    serviceFee: 0
                  });
                  const freshInvoiceId = generateNewAuctionInvoiceId();
                  const nowIso = new Date().toISOString();
                  const tx: RekberTransaction = {
                    orderId: freshInvoiceId,
                    geckoId: gecko.id,
                    step: 1,
                    sourceType: 'lelang',
                    status: 'unpaid',
                    sellerId: resolvedSellerId,
                    buyerId: resolvedBuyerId,
                    totalAmount: pricing.totalAmount,
                    subtotal: pricing.subtotal,
                    shippingFee: pricing.shippingFee,
                    rekberFee: pricing.rekberFee,
                    serviceFee: pricing.serviceFee,
                    buyerName: recipientName.trim() || currentBreeder?.name || currentBidderName || 'Buyer GeckoHub',
                    buyerPhone: recipientPhone.trim() || currentBreeder?.phone || '',
                    buyerAddress: recipientAddress.trim(),
                    courier: 'JNE Cargo',
                    service: 'CARGO',
                    geckoNames: [gecko.name],
                    sellerFarmName: gecko.seller?.farmName,
                    sellerName: gecko.seller?.name,
                    sellerPhone: gecko.seller?.phone || '',
                    buyerBankName: '',
                    buyerAccountNumber: '',
                    buyerHasConfirmedPaid: false,
                    createdAt: nowIso,
                    updatedAt: nowIso
                  };
                  saveRekberTransaction(tx);
                  saveActiveRekberTransaction(tx);
                  setInvoiceTx(tx);
                  setIsInvoiceOpen(true);
                };

                const handleRecordMarketplaceDirectOrder = () => {
                  const nowIso = new Date().toISOString();
                  const pricing = calculateRekberPaymentTotals({
                    subtotal: gecko.price,
                    shippingFee: 0,
                    rekberFee: 0,
                    serviceFee: 0
                  });
                  const tx: RekberTransaction = {
                    orderId: marketplaceDraftOrderIdRef.current,
                    step: 1,
                    sourceType: 'marketplace',
                    status: 'unpaid',
                    sellerId: resolvedSellerId,
                    buyerId: resolvedBuyerId,
                    totalAmount: pricing.totalAmount,
                    subtotal: pricing.subtotal,
                    shippingFee: pricing.shippingFee,
                    rekberFee: pricing.rekberFee,
                    serviceFee: pricing.serviceFee,
                    buyerName: recipientName.trim() || currentBreeder?.name || currentBidderName || 'Buyer Marketplace',
                    buyerPhone: recipientPhone.trim() || currentBreeder?.phone || '',
                    buyerAddress: recipientAddress.trim() || gecko.location || 'Indonesia',
                    courier: 'TIKI',
                    service: 'ONS',
                    geckoNames: [gecko.name],
                    sellerFarmName: gecko.seller?.farmName,
                    sellerName: gecko.seller?.name,
                    sellerPhone: gecko.seller?.phone || '',
                    buyerHasConfirmedPaid: false,
                    createdAt: nowIso,
                    updatedAt: nowIso
                  };
                  saveRekberTransaction(tx);
                };

                // Format pesan WhatsApp otomatis untuk Marketplace
                const sellerPhoneClean = (gecko.seller?.phone || '08123456789').replace(/\D/g, '').replace(/^0/, '62');
                const waFormattedText = encodeURIComponent(
                  `Halo Mas ${gecko.seller?.name || ''} (${gecko.seller?.farmName || ''}), saya melihat listing gecko Anda di GeckoHub:\n\n` +
                  `🦎 *${gecko.name}*\n` +
                  `• Morph: ${gecko.morph}\n` +
                  `• Spesies: ${gecko.species}\n` +
                  `• Sex: ${gecko.gender}\n` +
                  `• Berat: ${gecko.weight}g\n` +
                  `• Harga: Rp ${gecko.price.toLocaleString('id-ID')}\n\n` +
                  `Apakah gecko ini masih tersedia? Saya ingin membelinya via GeckoHub. Terima kasih!`
                );
                const waUrl = `https://wa.me/${sellerPhoneClean}?text=${waFormattedText}`;

                return (
                  <div className="pt-4 border-t border-neutral-800 space-y-3.5">
                    {gecko.type === 'auction' ? (
                      <div className="space-y-3">
                        {/* Tombol Kuning UP untuk menaikkan lelang ke urutan teratas (dinonaktifkan jika lelang selesai) */}
                        {onBumpAuction && (
                          <button
                            type="button"
                            disabled={isAuctionEnded}
                            onClick={() => {
                              if (isAuctionEnded) return;
                              onBumpAuction(gecko.id);
                              onClose();
                            }}
                            className={`w-full py-3 px-4 font-extrabold rounded-2xl text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
                              isAuctionEnded
                                ? 'bg-amber-400/35 text-neutral-950/60 cursor-not-allowed opacity-60'
                                : 'bg-amber-400 hover:bg-amber-300 active:scale-98 text-neutral-950 cursor-pointer shadow-lg'
                            }`}
                          >
                            <span>UP</span>
                          </button>
                        )}

                        {/* Tombol Bayar via Rekber: aktif hanya setelah lelang selesai & memiliki pemenang */}
                        <button
                          type="button"
                          disabled={!isAuctionEnded || !hasValidWinner}
                          onClick={handlePayViaRekber}
                          className={`w-full py-3.5 px-4 font-bold rounded-2xl text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
                            isAuctionEnded && hasValidWinner
                              ? 'bg-emerald-500 hover:bg-emerald-400 active:scale-98 text-neutral-950 cursor-pointer shadow-lg'
                              : 'bg-neutral-800 text-neutral-500 border border-neutral-700 cursor-not-allowed opacity-70'
                          }`}
                        >
                          <span>Bayar via Rekber</span>
                        </button>
                      </div>
                    ) : isOwner ? (
                      <div className="space-y-2.5 pt-1">
                        {isGeckoSold(gecko) ? (
                          <>
                            <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200 text-center font-semibold">
                              Produk ini sedang berstatus Terjual.
                            </div>
                            {onToggleGeckoSoldStatus && (
                              <button
                                type="button"
                                disabled={isTogglingSold}
                                onClick={async () => {
                                  setIsTogglingSold(true);
                                  try {
                                    await onToggleGeckoSoldStatus(gecko, 'available');
                                  } finally {
                                    setIsTogglingSold(false);
                                  }
                                }}
                                className="w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-2xl text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                              >
                                <span>{isTogglingSold ? 'Memproses...' : 'Aktifkan Kembali Produk'}</span>
                              </button>
                            )}
                          </>
                        ) : (
                          <div className="space-y-2">
                            {(onEditListing || onDeleteListing) && (
                              <div className="grid grid-cols-2 gap-2">
                                {onEditListing && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditName(gecko.name);
                                      setEditMorph(gecko.morph);
                                      setEditPrice(String(gecko.price));
                                      setEditDesc(gecko.description || '');
                                      setIsEditingListing(true);
                                    }}
                                    className="py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-100 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    <Edit3 className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Edit</span>
                                  </button>
                                )}
                                {onDeleteListing && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteOpen(true)}
                                    className="py-2.5 px-3 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/60 text-rose-300 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                                    <span>Hapus</span>
                                  </button>
                                )}
                              </div>
                            )}
                            {onToggleGeckoSoldStatus && (
                              <button
                                type="button"
                                disabled={isTogglingSold}
                                onClick={async () => {
                                  setIsTogglingSold(true);
                                  try {
                                    await onToggleGeckoSoldStatus(gecko, 'sold');
                                  } finally {
                                    setIsTogglingSold(false);
                                  }
                                }}
                                className="w-full py-3.5 px-4 bg-red-600 hover:bg-red-500 active:scale-98 text-white font-bold rounded-2xl text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-50"
                              >
                                <span>{isTogglingSold ? 'Memproses...' : 'Tandai Terjual'}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ) : isGeckoSold(gecko) ? (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled
                          className="w-full py-3 px-4 bg-neutral-800 text-neutral-500 border border-neutral-700 font-bold rounded-xl text-xs cursor-not-allowed opacity-70"
                        >
                          Listing Sudah Terjual
                        </button>
                      </div>
                    ) : (
                      /* KHUSUS MARKETPLACE: Langsung Tombol Chat WhatsApp Terhubung ke Nomer Seller */
                      <div className="space-y-2.5 pt-1">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={handleRecordMarketplaceDirectOrder}
                          className="w-full py-3.5 px-4 bg-emerald-500 hover:bg-emerald-400 active:scale-98 text-neutral-950 font-bold rounded-2xl text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                        >
                          <span>Chat Whatsapp</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => {
                            onAddToCart(gecko);
                            onClose();
                          }}
                          className="w-full py-2.5 px-4 bg-neutral-950 hover:bg-neutral-800 text-emerald-400 border border-emerald-500/30 font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <span>+ Tambah ke Keranjang</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen Image Zoom Lightbox Modal */}
      {isZoomOpen && (
        <div 
          className="fixed inset-0 z-60 bg-black/95 backdrop-blur-md flex flex-col items-center justify-between p-4 animate-in fade-in duration-200"
          onClick={() => setIsZoomOpen(false)}
        >
          {/* Top Bar Zoom Controls */}
          <div 
            className="w-full max-w-4xl flex items-center justify-between text-white py-2 z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#FFFFFF]">{gecko.name}</span>
              <span className="text-xs text-[#FFFFFF]">·</span>
              <span className="text-xs text-[#FFFFFF] font-mono">{Math.round(zoomLevel * 100)}%</span>
            </div>

            <div className="flex items-center gap-2 bg-neutral-900/90 border border-neutral-800 rounded-xl p-1.5 shadow-xl">
              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.max(0.8, prev - 0.25))}
                className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-300 hover:text-white cursor-pointer transition-colors"
                title="Perkecil (-)"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomLevel(1)}
                className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-300 hover:text-white cursor-pointer transition-colors"
                title="Reset Zoom"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.min(3, prev + 0.25))}
                className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-300 hover:text-white cursor-pointer transition-colors"
                title="Perbesar (+)"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <div className="w-px h-4 bg-neutral-700 mx-1" />
              <button
                type="button"
                onClick={() => setIsZoomOpen(false)}
                className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 cursor-pointer transition-colors"
                title="Tutup Zoom (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Zoomable Image Container */}
          <div 
            className="flex-1 w-full flex items-center justify-center overflow-auto p-4 cursor-grab active:cursor-grabbing"
            onClick={(e) => e.stopPropagation()}
          >
            {selectedImage && selectedImage.trim() ? (
              <img
                src={selectedImage}
                alt={gecko.name}
                referrerPolicy="no-referrer"
                style={{ transform: `scale(${zoomLevel})`, transition: 'transform 0.2s ease-out' }}
                className="max-h-[82vh] max-w-[90vw] object-contain rounded-xl shadow-2xl select-none"
              />
            ) : null}
          </div>

          <div className="text-center text-xs text-[#FFFFFF] pb-2 z-10 pointer-events-none">
            Gunakan tombol zoom atau klik di luar gambar untuk kembali
          </div>
        </div>
      )}

      {/* Invoice Modal Saat Klik Bayar via Rekber di Lelang */}
      {isInvoiceOpen && (
        <InvoiceModal
          isOpen={isInvoiceOpen}
          onClose={() => setIsInvoiceOpen(false)}
          transaction={invoiceTx}
          isOwner={isOwner}
          currentBreeder={currentBreeder}
          sellerPhone={gecko.seller?.phone}
          users={users}
        />
      )}
      {/* Edit Marketplace Listing Modal */}
      {isEditingListing && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setIsEditingListing(false)}
        >
          <div
            className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-3.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-white">Edit Produk Marketplace</h4>
              <button
                type="button"
                onClick={() => setIsEditingListing(false)}
                className="p-1 rounded-lg text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block text-neutral-300 font-semibold mb-1">Nama Produk *</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-neutral-300 font-semibold mb-1">Morph *</label>
                <input
                  type="text"
                  value={editMorph}
                  onChange={(e) => setEditMorph(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-neutral-300 font-semibold mb-1">Harga (Rp) *</label>
                <input
                  type="number"
                  min={1000}
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-neutral-300 font-semibold mb-1">Deskripsi</label>
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsEditingListing(false)}
                className="px-4 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const parsedPrice = Math.max(1000, Math.round(Number(editPrice) || gecko.price));
                  if (!editName.trim() || !editMorph.trim()) return;
                  onEditListing?.(gecko.id, {
                    name: editName.trim(),
                    morph: editMorph.trim(),
                    price: parsedPrice,
                    description: editDesc.trim()
                  });
                  setIsEditingListing(false);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer"
              >
                Simpan Perubahan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Marketplace Listing Confirmation */}
      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setConfirmDeleteOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-neutral-900 border border-rose-800/70 rounded-2xl p-5 space-y-3.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-sm font-black text-white">Hapus Produk Marketplace?</h4>
            <p className="text-xs text-neutral-300">
              Listing <strong className="text-white">{gecko.name}</strong> akan dihapus permanen dari katalog Marketplace.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="px-4 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onDeleteListing?.(gecko.id);
                  onClose();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
