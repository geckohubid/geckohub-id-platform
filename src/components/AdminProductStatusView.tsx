import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  History,
  Package,
  Search,
  Tag,
  UserCheck
} from 'lucide-react';
import {
  GeckoItem,
  ProductStatusHistoryEntry,
  ProductStatusRecord,
  isGeckoSold
} from '../types/gecko';
import { fetchAdminProductStatusMonitor } from '../utils/productStatusApi';

interface AdminProductStatusViewProps {
  adminToken: string;
  geckos?: GeckoItem[];
  onStatusesSynced?: (statuses: Record<string, ProductStatusRecord>) => void;
}

export const AdminProductStatusView: React.FC<AdminProductStatusViewProps> = ({
  adminToken,
  geckos = [],
  onStatusesSynced
}) => {
  const [subTab, setSubTab] = useState<'history' | 'products'>('history');
  const [statusFilter, setStatusFilter] = useState<'all' | 'sold' | 'available'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    totalTracked: 0,
    soldCount: 0,
    availableCount: 0,
    totalChanges: 0
  });
  const [statuses, setStatuses] = useState<Record<string, ProductStatusRecord>>({});
  const [history, setHistory] = useState<ProductStatusHistoryEntry[]>([]);

  const loadMonitorData = useCallback(async () => {
    if (!adminToken) return;
    setIsLoading(true);
    setError(null);
    const res = await fetchAdminProductStatusMonitor(adminToken, {
      status: statusFilter,
      search: searchTerm
    });
    setIsLoading(false);
    if (!res.success) {
      setError(res.error || 'Gagal memuat monitoring status produk.');
      return;
    }
    setSummary(res.summary);
    setStatuses(res.statuses);
    setHistory(res.history);
    onStatusesSynced?.(res.statuses);
  }, [adminToken, statusFilter, searchTerm, onStatusesSynced]);

  useEffect(() => {
    void loadMonitorData();
  }, [loadMonitorData]);

  const combinedProducts = useMemo(() => {
    const map = new Map<
      string,
      {
        geckoId: string;
        productName: string;
        morph: string;
        species: string;
        price: number;
        image?: string;
        sellerFarmName: string;
        sellerName: string;
        status: 'sold' | 'available';
        updatedAtWib?: string;
        updatedByAccountLabel?: string;
      }
    >();

    for (const g of geckos) {
      if (g.type !== 'marketplace') continue;
      const rec = statuses[g.id];
      const status: 'sold' | 'available' = rec
        ? rec.status
        : isGeckoSold(g)
          ? 'sold'
          : 'available';
      map.set(g.id, {
        geckoId: g.id,
        productName: rec?.productName || g.name,
        morph: rec?.morph || g.morph,
        species: rec?.species || g.species,
        price: typeof rec?.price === 'number' ? rec.price : g.price,
        image: rec?.image || g.image,
        sellerFarmName: rec?.sellerFarmName || g.seller.farmName,
        sellerName: rec?.sellerName || g.seller.name,
        status,
        updatedAtWib: rec?.updatedAtWib,
        updatedByAccountLabel: rec?.updatedByAccountLabel
      });
    }

    for (const [gid, rec] of Object.entries(statuses)) {
      if (map.has(gid)) continue;
      map.set(gid, {
        geckoId: gid,
        productName: rec.productName,
        morph: rec.morph || '-',
        species: rec.species || '-',
        price: rec.price || 0,
        image: rec.image,
        sellerFarmName: rec.sellerFarmName,
        sellerName: rec.sellerName,
        status: rec.status,
        updatedAtWib: rec.updatedAtWib,
        updatedByAccountLabel: rec.updatedByAccountLabel
      });
    }

    const q = searchTerm.trim().toLowerCase();
    return Array.from(map.values())
      .filter((item) => {
        if (statusFilter === 'sold' && item.status !== 'sold') return false;
        if (statusFilter === 'available' && item.status !== 'available') return false;
        if (q) {
          const hay = [
            item.productName,
            item.morph,
            item.species,
            item.sellerFarmName,
            item.sellerName,
            item.updatedByAccountLabel,
            item.geckoId
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'sold' ? -1 : 1;
        return a.productName.localeCompare(b.productName);
      });
  }, [geckos, statuses, statusFilter, searchTerm]);

  const marketplaceSoldCount = useMemo(() => {
    const ids = new Set<string>();
    for (const g of geckos) {
      if (g.type === 'marketplace' && (statuses[g.id]?.status === 'sold' || (!statuses[g.id] && isGeckoSold(g)))) {
        ids.add(g.id);
      }
    }
    for (const [gid, rec] of Object.entries(statuses)) {
      if (rec.status === 'sold') ids.add(gid);
    }
    return Math.max(summary.soldCount, ids.size);
  }, [geckos, statuses, summary.soldCount]);

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-neutral-950 border border-red-900/50 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-red-400">
              Produk Berstatus SOLD
            </span>
            <p className="text-2xl font-black text-red-400 font-mono mt-0.5">{marketplaceSoldCount}</p>
          </div>
          <Tag className="w-5 h-5 text-red-400" />
        </div>

        <div className="p-4 rounded-xl bg-neutral-950 border border-emerald-900/40 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Produk Diaktifkan Kembali
            </span>
            <p className="text-2xl font-black text-emerald-400 font-mono mt-0.5">{summary.availableCount}</p>
          </div>
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
        </div>

        <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Total Perubahan Status
            </span>
            <p className="text-2xl font-black text-white font-mono mt-0.5">{summary.totalChanges}</p>
          </div>
          <History className="w-5 h-5 text-emerald-400" />
        </div>
      </div>

      {/* Sub-navigation & Controls */}
      <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-colors ${
              subTab === 'history'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Riwayat Marketplace</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('products')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-colors ${
              subTab === 'products'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Daftar Produk Marketplace</span>
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari produk, farm penjual, atau akun pengubah..."
              className="w-full pl-10 pr-4 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center justify-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border ${
                statusFilter === 'all'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('sold')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border ${
                statusFilter === 'sold'
                  ? 'bg-red-600/20 text-red-300 border-red-500/40'
                  : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
              }`}
            >
              Terjual
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('available')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border ${
                statusFilter === 'available'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
              }`}
            >
              Tersedia
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      {subTab === 'history' ? (
        <div className="space-y-3">
          {history.length === 0 ? (
            <div className="p-10 text-center bg-neutral-950/60 border border-neutral-800 rounded-2xl">
              <History className="w-8 h-8 text-neutral-600 mx-auto mb-2" />
              <p className="text-sm font-bold text-neutral-300">Belum ada riwayat perubahan status produk</p>
              <p className="text-xs text-neutral-500 mt-1">
                Setiap perubahan status Terjual (SOLD) atau Aktifkan Kembali oleh penjual akan tercatat otomatis di sini.
              </p>
            </div>
          ) : (
            history.map((entry) => {
              const markedSold = entry.newStatus === 'sold';
              return (
                <div
                  key={entry.id}
                  className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-white">{entry.productName}</h4>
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

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-400">
                      <span>
                        Toko / Penjual:{' '}
                        <strong className="text-neutral-200">
                          {entry.sellerFarmName || entry.sellerName || '-'}
                        </strong>
                      </span>
                      {entry.morph && (
                        <span>
                          Morph: <span className="text-neutral-300">{entry.morph}</span>
                        </span>
                      )}
                      {typeof entry.price === 'number' && entry.price > 0 && (
                        <span className="font-mono text-emerald-400">
                          Rp {entry.price.toLocaleString('id-ID')}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-neutral-400">
                      <span className="flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>
                          Diubah oleh: <strong className="text-white">{entry.actorAccountLabel}</strong>
                        </span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-neutral-500" />
                        <span>{entry.changedAtWib}</span>
                      </span>
                    </div>

                    {entry.note && (
                      <p className="text-[11px] text-neutral-300 bg-neutral-900/90 border border-neutral-800 rounded-lg px-2.5 py-1.5 mt-1">
                        Catatan: {entry.note}
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {combinedProducts.length === 0 ? (
            <div className="p-10 text-center bg-neutral-950/60 border border-neutral-800 rounded-2xl">
              <Package className="w-8 h-8 text-neutral-600 mx-auto mb-2" />
              <p className="text-sm font-bold text-neutral-300">Tidak ada produk yang cocok</p>
            </div>
          ) : (
            combinedProducts.map((item) => {
              const isSold = item.status === 'sold';
              return (
                <div
                  key={item.geckoId}
                  className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-neutral-900 shrink-0 border border-neutral-800">
                      {item.image && (
                        <img
                          src={item.image}
                          alt={item.productName}
                          className="w-full h-full object-cover"
                        />
                      )}
                      {isSold && (
                        <span
                          data-no-translate="true"
                          className="absolute top-1 right-1 px-1 py-0.5 rounded bg-red-600 text-white text-[8px] font-extrabold uppercase"
                        >
                          SOLD
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                        {item.productName}
                      </h4>
                      <p className="text-[11px] text-neutral-400 truncate">
                        {item.sellerFarmName} · {item.morph}
                      </p>
                      <p className="text-xs font-mono font-bold text-emerald-400">
                        Rp {item.price.toLocaleString('id-ID')}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase border ${
                        isSold
                          ? 'bg-red-600 text-white border-red-400/60'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      }`}
                    >
                      {isSold ? 'SOLD' : 'Tersedia'}
                    </span>
                    {item.updatedAtWib && (
                      <p className="text-[10px] text-neutral-500">{item.updatedAtWib}</p>
                    )}
                    {item.updatedByAccountLabel && (
                      <p className="text-[10px] text-neutral-400 truncate max-w-[160px]">
                        {item.updatedByAccountLabel}
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
