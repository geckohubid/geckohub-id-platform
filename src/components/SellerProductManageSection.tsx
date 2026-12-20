import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  History,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Tag,
  UserCheck,
  X
} from 'lucide-react';
import {
  GeckoItem,
  ProductStatusCode,
  ProductStatusHistoryEntry,
  SellerInfo,
  isGeckoSold
} from '../types/gecko';
import {
  fetchSellerProductHistory,
  loadLocalProductStatusBackup
} from '../utils/productStatusApi';

interface SellerProductManageSectionProps {
  seller: SellerInfo;
  currentBreeder?: SellerInfo | null;
  breederGeckos: GeckoItem[];
  onOpenCreateListing?: () => void;
  onToggleGeckoSoldStatus?: (
    gecko: GeckoItem,
    targetStatus: ProductStatusCode,
    note?: string
  ) => Promise<{ success: boolean; error?: string }> | void;
}

export const SellerProductManageSection: React.FC<SellerProductManageSectionProps> = ({
  seller,
  currentBreeder,
  breederGeckos,
  onOpenCreateListing,
  onToggleGeckoSoldStatus
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | 'available' | 'sold'>('all');
  const [history, setHistory] = useState<ProductStatusHistoryEntry[]>(() => {
    const local = loadLocalProductStatusBackup().history || [];
    const farmLower = (seller.farmName || '').trim().toLowerCase();
    const nameLower = (seller.name || '').trim().toLowerCase();
    return local.filter(
      (h) =>
        (farmLower && h.sellerFarmName.toLowerCase() === farmLower) ||
        (nameLower && h.sellerName.toLowerCase() === nameLower)
    );
  });
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<{
    gecko: GeckoItem;
    targetStatus: ProductStatusCode;
  } | null>(null);
  const [statusNote, setStatusNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const authSeller = currentBreeder || seller;

  const marketplaceProducts = useMemo(() => {
    return breederGeckos.filter((g) => g.type === 'marketplace');
  }, [breederGeckos]);

  const soldCount = useMemo(
    () => marketplaceProducts.filter((g) => isGeckoSold(g)).length,
    [marketplaceProducts]
  );
  const availableCount = marketplaceProducts.length - soldCount;

  const filteredProducts = useMemo(() => {
    return marketplaceProducts.filter((g) => {
      const sold = isGeckoSold(g);
      if (filterStatus === 'sold') return sold;
      if (filterStatus === 'available') return !sold;
      return true;
    });
  }, [marketplaceProducts, filterStatus]);

  const loadHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    const res = await fetchSellerProductHistory(authSeller);
    setIsLoadingHistory(false);
    if (res.success) {
      setHistory(res.history);
    }
  }, [authSeller]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleConfirmStatusChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmTarget || !onToggleGeckoSoldStatus || isSubmitting) return;
    setIsSubmitting(true);
    setActionError(null);
    const result = await onToggleGeckoSoldStatus(
      confirmTarget.gecko,
      confirmTarget.targetStatus,
      statusNote
    );
    setIsSubmitting(false);
    if (result && !result.success) {
      setActionError(result.error || 'Gagal memperbarui status produk.');
      return;
    }
    setConfirmTarget(null);
    setStatusNote('');
    void loadHistory();
  };

  return (
    <div className="space-y-5 animate-in fade-in">
      {/* Header & Ringkasan Status */}
      <div className="p-4 sm:p-5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white">Kelola Produk</h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Ubah status produk Marketplace menjadi Terjual (SOLD) atau aktifkan kembali kapan saja.
            </p>
          </div>
          {onOpenCreateListing && (
            <button
              type="button"
              onClick={onOpenCreateListing}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Produk</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 rounded-xl bg-neutral-900/90 border border-neutral-800">
            <span className="text-[10px] uppercase tracking-wider text-neutral-400 font-semibold block">
              Total Produk
            </span>
            <span className="text-lg font-black text-white font-mono">
              {marketplaceProducts.length}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-neutral-900/90 border border-emerald-900/40">
            <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold block">
              Tersedia
            </span>
            <span className="text-lg font-black text-emerald-400 font-mono">
              {availableCount}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-neutral-900/90 border border-red-900/40">
            <span className="text-[10px] uppercase tracking-wider text-red-400 font-semibold block">
              Terjual (SOLD)
            </span>
            <span className="text-lg font-black text-red-400 font-mono">
              {soldCount}
            </span>
          </div>
        </div>

        {/* Filter Status */}
        <div className="flex items-center gap-2 overflow-x-auto pt-1">
          <button
            type="button"
            onClick={() => setFilterStatus('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border transition-colors ${
              filterStatus === 'all'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
            }`}
          >
            Semua ({marketplaceProducts.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('available')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border transition-colors ${
              filterStatus === 'available'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
            }`}
          >
            Tersedia ({availableCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('sold')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border transition-colors ${
              filterStatus === 'sold'
                ? 'bg-red-600/20 text-red-300 border-red-500/40'
                : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
            }`}
          >
            Terjual / SOLD ({soldCount})
          </button>
        </div>
      </div>

      {/* Daftar Produk Marketplace Penjual */}
      {filteredProducts.length === 0 ? (
        <div className="p-8 text-center rounded-2xl bg-neutral-950/60 border border-neutral-800 space-y-2">
          <Package className="w-8 h-8 text-neutral-600 mx-auto" />
          <p className="text-sm font-bold text-neutral-300">
            Belum ada produk Marketplace pada kategori ini
          </p>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto">
            Tambahkan listing Marketplace terlebih dahulu agar Anda dapat menandai produk terjual atau mengaktifkannya kembali.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredProducts.map((gecko) => {
            const sold = isGeckoSold(gecko);
            return (
              <div
                key={gecko.id}
                className="p-3.5 sm:p-4 rounded-xl bg-neutral-950 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="relative w-20 h-16 rounded-lg overflow-hidden bg-neutral-900 border border-neutral-800 shrink-0">
                    {gecko.image && gecko.image.trim() ? (
                      <img
                        src={gecko.image}
                        alt={gecko.name}
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                    {sold && (
                      <div
                        data-no-translate="true"
                        className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-extrabold uppercase tracking-wider shadow"
                      >
                        SOLD
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                        {gecko.name}
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase border ${
                          sold
                            ? 'bg-red-600/20 text-red-300 border-red-500/40'
                            : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        }`}
                      >
                        {sold ? 'SOLD' : 'Tersedia'}
                      </span>
                    </div>

                    <p className="text-[11px] text-neutral-400 truncate">
                      {gecko.species} · {gecko.morph} · {gecko.gender} · {gecko.weight}g
                    </p>

                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-xs sm:text-sm font-mono font-bold text-emerald-400">
                        Rp {gecko.price.toLocaleString('id-ID')}
                      </span>
                      {sold && gecko.soldAt && (
                        <span className="text-[10px] text-neutral-500">
                          Terjual:{' '}
                          {new Date(gecko.soldAt).toLocaleString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0">
                  {sold ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActionError(null);
                        setStatusNote('');
                        setConfirmTarget({ gecko, targetStatus: 'available' });
                      }}
                      className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Aktifkan Kembali Produk</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActionError(null);
                        setStatusNote('');
                        setConfirmTarget({ gecko, targetStatus: 'sold' });
                      }}
                      className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 shadow-sm"
                    >
                      <Tag className="w-3.5 h-3.5" />
                      <span>Tandai Terjual</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Riwayat Perubahan Status Produk */}
      <div className="p-4 sm:p-5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-800">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-400" />
            <h4 className="text-xs sm:text-sm font-bold text-white">
              Riwayat Perubahan Status Produk
            </h4>
          </div>
          <button
            type="button"
            onClick={() => void loadHistory()}
            disabled={isLoadingHistory}
            className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer border border-neutral-800"
          >
            <RefreshCw className={`w-3 h-3 ${isLoadingHistory ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-neutral-500 py-4 text-center">
            Belum ada riwayat perubahan status produk untuk toko Anda.
          </p>
        ) : (
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {history.map((entry) => {
              const markedSold = entry.newStatus === 'sold';
              return (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl bg-neutral-900/70 border border-neutral-800 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold text-white">{entry.productName}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase border ${
                        markedSold
                          ? 'bg-red-600/20 text-red-300 border-red-500/40'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      }`}
                    >
                      {entry.previousStatus === 'sold' ? 'SOLD' : 'Tersedia'} →{' '}
                      {markedSold ? 'SOLD' : 'Tersedia'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-neutral-400">
                    <span className="flex items-center gap-1">
                      <UserCheck className="w-3 h-3 text-emerald-400" />
                      <span>{entry.actorAccountLabel}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-neutral-500" />
                      <span>{entry.changedAtWib}</span>
                    </span>
                  </div>

                  {entry.note && (
                    <p className="text-[11px] text-neutral-300 pt-0.5">Catatan: {entry.note}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Konfirmasi Tandai Terjual / Aktifkan Kembali Produk */}
      {confirmTarget && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
          onClick={() => !isSubmitting && setConfirmTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-neutral-900 border border-neutral-800 p-5 shadow-2xl space-y-4 animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                {confirmTarget.targetStatus === 'sold' ? (
                  <Tag className="w-4 h-4 text-red-400" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                )}
                <h3 className="text-sm font-bold text-white">
                  {confirmTarget.targetStatus === 'sold'
                    ? 'Konfirmasi Tandai Terjual'
                    : 'Konfirmasi Aktifkan Kembali Produk'}
                </h3>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirmTarget(null)}
                className="p-1 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmStatusChange} className="space-y-4">
              <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center gap-3">
                {confirmTarget.gecko.image && confirmTarget.gecko.image.trim() ? (
                  <img
                    src={confirmTarget.gecko.image}
                    alt={confirmTarget.gecko.name}
                    className="w-14 h-14 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-neutral-900 border border-neutral-800 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">
                    {confirmTarget.gecko.name}
                  </p>
                  <p className="text-[11px] text-neutral-400 truncate">
                    {confirmTarget.gecko.morph}
                  </p>
                  <p className="text-xs font-mono font-bold text-emerald-400 mt-0.5">
                    Rp {confirmTarget.gecko.price.toLocaleString('id-ID')}
                  </p>
                </div>
              </div>

              <p className="text-xs text-neutral-300 leading-relaxed">
                {confirmTarget.targetStatus === 'sold'
                  ? 'Setelah dikonfirmasi, sistem akan menampilkan label SOLD berwarna merah di pojok kanan atas foto produk. Produk tetap tampil di Marketplace sebagai riwayat terjual dan tidak dapat dibeli atau dimasukkan ke keranjang.'
                  : 'Produk akan diaktifkan kembali menjadi Tersedia. Label SOLD akan dihapus dan pembeli dapat membeli atau memasukkan produk ini ke keranjang lagi.'}
              </p>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  Catatan Perubahan (Opsional)
                </label>
                <input
                  type="text"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  maxLength={250}
                  placeholder={
                    confirmTarget.targetStatus === 'sold'
                      ? 'Misal: Terjual langsung ke pembeli'
                      : 'Misal: Batal transaksi / stok tersedia kembali'
                  }
                  className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {actionError && (
                <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
                  {actionError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setConfirmTarget(null)}
                  className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    confirmTarget.targetStatus === 'sold'
                      ? 'bg-red-600 hover:bg-red-500 text-white'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950'
                  }`}
                >
                  {isSubmitting
                    ? 'Menyimpan...'
                    : confirmTarget.targetStatus === 'sold'
                      ? 'Konfirmasi Tandai Terjual'
                      : 'Aktifkan Kembali Produk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
