import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Gavel,
  Lock,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Users,
  Wallet,
  X
} from 'lucide-react';
import {
  getAllRekberTransactions,
  REKBER_STEPS,
  replaceAllRekberTransactionsFromServer,
  SenderAccountVerificationLog,
  TransactionStatusCode
} from '../utils/rekberStorage';
import { RekberSenderAccount } from '../utils/rekberPricing';
import { verifyAdminSenderAccount } from '../utils/rekberPaymentApi';
import { getMarketplaceOrderStatusLabel } from '../utils/sellerPaymentConfig';
import {
  MonitoringSummary,
  NormalizedTransaction,
  UserMonitoringDetail,
  UserMonitoringRow
} from '../utils/transactionMonitoring';
import { getSellerReputationInfo, SellerBadgeEmblem } from './SellerBadges';

interface MonitoringUserViewProps {
  adminToken: string;
  onTransactionsSynced?: (sellerDealsMap: Record<string, number>) => void;
}

const EMPTY_SUMMARY: MonitoringSummary = {
  totalSuccess: 0,
  lelangSuccess: 0,
  marketplaceSuccess: 0,
  activeSuccessUsersCount: 0,
  totalTransactionsAllStatus: 0
};

function formatDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const MonitoringUserView: React.FC<MonitoringUserViewProps> = ({
  adminToken,
  onTransactionsSynced
}) => {
  const [subTab, setSubTab] = useState<'users' | 'transactions'>('users');
  const [summary, setSummary] = useState<MonitoringSummary>(EMPTY_SUMMARY);
  const [userRows, setUserRows] = useState<UserMonitoringRow[]>([]);
  const [transactions, setTransactions] = useState<NormalizedTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'marketplace' | 'lelang'>('all');
  const [periodPreset, setPeriodPreset] = useState<'all' | 'today' | '7days' | 'custom'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // User detail & Transaction detail modals
  const [selectedUserDetail, setSelectedUserDetail] = useState<UserMonitoringDetail | null>(null);
  const [selectedTxDetail, setSelectedTxDetail] = useState<NormalizedTransaction | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  // Status update tracking
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Verifikasi Rekening Pengirim (Data Pribadi Pengguna - hanya diakses jika perlu & berdasar)
  const [verifyingOrderId, setVerifyingOrderId] = useState<string | null>(null);
  const [verificationBasisInput, setVerificationBasisInput] = useState(
    'Verifikasi kecocokan mutasi transfer masuk'
  );
  const [verificationNoteInput, setVerificationNoteInput] = useState('');
  const [isSubmittingVerification, setIsSubmittingVerification] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [verifiedSendersByOrder, setVerifiedSendersByOrder] = useState<
    Record<
      string,
      {
        senderAccount: RekberSenderAccount;
        log: SenderAccountVerificationLog;
      }
    >
  >({});

  const handleOpenSenderVerification = (orderId: string) => {
    setVerifyingOrderId((prev) => (prev === orderId ? null : orderId));
    setVerificationBasisInput('Verifikasi kecocokan mutasi transfer masuk');
    setVerificationNoteInput('');
    setVerificationError(null);
  };

  const handleConfirmVerifySender = async (orderId: string) => {
    if (!adminToken || isSubmittingVerification) return;
    if (verificationBasisInput.trim().length < 8) {
      setVerificationError('Pilih atau tulis dasar verifikasi yang valid (minimal 8 karakter).');
      return;
    }
    setIsSubmittingVerification(true);
    setVerificationError(null);
    try {
      const res = await verifyAdminSenderAccount({
        adminToken,
        orderId,
        basis: verificationBasisInput.trim(),
        note: verificationNoteInput.trim() || undefined
      });
      if (!res.success || !res.senderAccount || !res.verificationLog) {
        setVerificationError(res.error || 'Gagal memverifikasi akses data rekening pengirim.');
        return;
      }
      setVerifiedSendersByOrder((prev) => ({
        ...prev,
        [orderId]: {
          senderAccount: res.senderAccount!,
          log: res.verificationLog!
        }
      }));
      setVerifyingOrderId(null);
    } catch {
      setVerificationError('Gagal terhubung ke server verifikasi.');
    } finally {
      setIsSubmittingVerification(false);
    }
  };

  const handleHideSenderAccount = (orderId: string) => {
    setVerifiedSendersByOrder((prev) => {
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
  };

  const fetchMonitoringData = useCallback(
    async (silent = false, manual = false) => {
      if (!adminToken) return;
      if (!silent) {
        setIsLoading(true);
        setErrorMsg(null);
      }
      try {
        const params = new URLSearchParams();
        if (searchTerm.trim()) params.set('search', searchTerm.trim());
        if (startDate) params.set('startDate', startDate);
        if (endDate) params.set('endDate', endDate);
        params.set('_ts', String(Date.now()));

        const res = await fetch(`/api/admin/monitoring/transactions?${params.toString()}`, {
          headers: { 'x-admin-token': adminToken },
          cache: 'no-store'
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          if (!silent) setErrorMsg(data.error || 'Gagal memuat data monitoring transaksi.');
          return;
        }
        setSummary(data.summary || EMPTY_SUMMARY);
        setUserRows(Array.isArray(data.users) ? data.users : []);
        setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
        if (Array.isArray(data.rawTransactions)) {
          replaceAllRekberTransactionsFromServer(data.rawTransactions);
        }
        if (data.sellerDealsMap) {
          onTransactionsSynced?.(data.sellerDealsMap);
        }
        if (manual) {
          setFeedbackMsg('Data monitoring transaksi berhasil dimuat ulang.');
          setTimeout(() => setFeedbackMsg(null), 3000);
        }
      } catch {
        if (!silent) setErrorMsg('Gagal terhubung ke server monitoring transaksi.');
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [adminToken, searchTerm, startDate, endDate, onTransactionsSynced]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMonitoringData(false);
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchMonitoringData]);

  useEffect(() => {
    const handleTxUpdated = () => {
      void fetchMonitoringData(true);
    };
    window.addEventListener('rekber_tx_updated', handleTxUpdated);
    return () => window.removeEventListener('rekber_tx_updated', handleTxUpdated);
  }, [fetchMonitoringData]);

  const handleApplyPreset = (preset: 'all' | 'today' | '7days') => {
    setPeriodPreset(preset);
    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
      return;
    }
    const now = new Date();
    const todayStr = formatDateInput(now);
    if (preset === 'today') {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === '7days') {
      const prev = new Date(now);
      prev.setDate(prev.getDate() - 6);
      setStartDate(formatDateInput(prev));
      setEndDate(todayStr);
    }
  };

  const handleOpenUserDetail = async (userId: string) => {
    if (!adminToken) return;
    setIsLoadingDetail(true);
    try {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      const res = await fetch(
        `/api/admin/monitoring/users/${encodeURIComponent(userId)}?${params.toString()}`,
        { headers: { 'x-admin-token': adminToken } }
      );
      const data = await res.json();
      if (res.ok && data.success && data.detail) {
        setSelectedUserDetail(data.detail);
      } else {
        setErrorMsg(data.error || 'Gagal memuat detail transaksi pengguna.');
      }
    } catch {
      setErrorMsg('Gagal memuat detail transaksi pengguna.');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleUpdateTransactionStatus = async (
    orderId: string,
    payload: {
      step?: number;
      status?: TransactionStatusCode;
    }
  ) => {
    if (!adminToken) return;
    setUpdatingOrderId(orderId);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/admin/transactions/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal memperbarui status transaksi.');
        return;
      }

      if (data.summary) setSummary(data.summary);
      if (Array.isArray(data.users)) setUserRows(data.users);
      if (Array.isArray(data.transactions)) {
        setTransactions(data.transactions);
        if (selectedTxDetail && selectedTxDetail.orderId === orderId) {
          const updatedNorm = (data.transactions as NormalizedTransaction[]).find(
            (t) => t.orderId === orderId
          );
          if (updatedNorm) setSelectedTxDetail(updatedNorm);
        }
      }
      if (data.transaction) {
        const localTxs = getAllRekberTransactions();
        const exists = localTxs.some((t) => t.orderId === orderId);
        const updatedLocal = exists
          ? localTxs.map((t) => (t.orderId === orderId ? data.transaction : t))
          : [data.transaction, ...localTxs];
        replaceAllRekberTransactionsFromServer(updatedLocal);
      }
      if (data.sellerDealsMap) {
        onTransactionsSynced?.(data.sellerDealsMap);
      }
      setFeedbackMsg(`Status transaksi ${orderId} berhasil diperbarui.`);
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch {
      setErrorMsg('Gagal terhubung ke server saat memperbarui status.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const deduplicatedTransactions = Array.from(
    new Map(transactions.map((tx) => [tx.orderId, tx])).values()
  );

  const filteredTransactions = deduplicatedTransactions.filter((tx) => {
    if (sourceFilter !== 'all' && tx.sourceType !== sourceFilter) {
      return false;
    }
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      tx.orderId.toLowerCase().includes(q) ||
      (tx.transactionId && tx.transactionId.toLowerCase().includes(q)) ||
      tx.sellerFarmName.toLowerCase().includes(q) ||
      tx.sellerName.toLowerCase().includes(q) ||
      tx.buyerName.toLowerCase().includes(q) ||
      tx.geckoNames.some((n) => n.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4">
      {/* Header & Sub-Navigation */}
      <div className="p-4 sm:p-5 rounded-2xl bg-neutral-950/90 border border-neutral-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-white">
              Monitoring Transaksi User
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5 text-justify">
              Data dihitung langsung dari transaksi Lelang &amp; Marketplace dengan status akhir selesai (terdeduplikasi per ID pesanan).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('users')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              subTab === 'users'
                ? 'bg-emerald-500 text-neutral-950 shadow-sm'
                : 'bg-neutral-900 text-neutral-300 border border-neutral-800 hover:border-neutral-700'
            }`}
          >
            Tabel Monitoring User
          </button>

          <button
            type="button"
            onClick={() => void fetchMonitoringData(false, true)}
            disabled={isLoading}
            title="Muat ulang data monitoring"
            className="px-3.5 py-2 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-emerald-500/40 text-neutral-200 hover:text-emerald-400 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-400' : ''}`} />
            <span>Muat Ulang</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('transactions')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              subTab === 'transactions'
                ? 'bg-emerald-500 text-neutral-950 shadow-sm'
                : 'bg-neutral-900 text-neutral-300 border border-neutral-800 hover:border-neutral-700'
            }`}
          >
            Monitoring Transaksi ({deduplicatedTransactions.length})
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}
      {feedbackMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 sm:p-4 rounded-xl bg-neutral-950/90 border border-neutral-800 flex items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
              TOTAL TRANSAKSI SELESAI
            </span>
            <p className="text-2xl font-black text-white font-mono mt-0.5">{summary.totalSuccess}</p>
            <span className="text-[10px] text-neutral-500">Seluruh jalur transaksi</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-400 shrink-0">
            <Wallet className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3.5 sm:p-4 rounded-xl bg-neutral-950/90 border border-neutral-800 flex items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
              SELESAI DARI LELANG
            </span>
            <p className="text-2xl font-black text-emerald-400 font-mono mt-0.5">{summary.lelangSuccess}</p>
            <span className="text-[10px] text-neutral-500">Lelang Live terverifikasi</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Gavel className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3.5 sm:p-4 rounded-xl bg-neutral-950/90 border border-neutral-800 flex items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
              SELESAI DARI MARKETPLACE
            </span>
            <p className="text-2xl font-black text-emerald-400 font-mono mt-0.5">{summary.marketplaceSuccess}</p>
            <span className="text-[10px] text-neutral-500">Pembelian langsung</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <ShoppingBag className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3.5 sm:p-4 rounded-xl bg-neutral-950/90 border border-neutral-800 flex items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-300 block">
              AKUN USER SUKSES
            </span>
            <p className="text-2xl font-black text-white font-mono mt-0.5">{summary.activeSuccessUsersCount}</p>
            <span className="text-[10px] text-neutral-500">Pernah transaksi selesai</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-300 shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-neutral-950/80 border border-neutral-800 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              subTab === 'transactions'
                ? 'Cari nomor transaksi, pembeli, penjual, atau produk...'
                : 'Cari nama user...'
            }
            className="w-full pl-10 pr-4 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {subTab === 'transactions' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-neutral-400 font-medium">Sumber Jalur:</span>
            {([
              { id: 'all', label: 'Semua Transaksi' },
              { id: 'marketplace', label: 'Marketplace' },
              { id: 'lelang', label: 'Lelang' }
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSourceFilter(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  sourceFilter === item.id
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-neutral-400 flex items-center gap-1 font-medium">
            <Calendar className="w-3.5 h-3.5 text-neutral-500" />
            <span>Periode:</span>
          </span>
          <button
            type="button"
            onClick={() => handleApplyPreset('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              periodPreset === 'all'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:text-white'
            }`}
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => handleApplyPreset('today')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              periodPreset === 'today'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:text-white'
            }`}
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => handleApplyPreset('7days')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              periodPreset === '7days'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:text-white'
            }`}
          >
            7 Hari
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex items-center gap-2">
            <label className="text-[11px] text-neutral-400 whitespace-nowrap">Dari Tanggal:</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setPeriodPreset('custom');
                setStartDate(e.target.value);
              }}
              className="flex-1 px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[11px] text-neutral-400 whitespace-nowrap">Sampai Tanggal:</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setPeriodPreset('custom');
                setEndDate(e.target.value);
              }}
              className="flex-1 px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* TAB A: Tabel Monitoring User */}
      {subTab === 'users' ? (
        <div className="rounded-2xl bg-neutral-950/90 border border-neutral-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-bold text-white">Daftar Monitoring Akun User</h4>
            <span className="text-[11px] text-emerald-400 font-medium">
              ↑↓ Diurutkan dari Total Transaksi Selesai Terbanyak
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-800 text-[10px] font-bold uppercase tracking-wider text-neutral-400 bg-neutral-900/50">
                  <th className="py-3 px-4">NOMOR</th>
                  <th className="py-3 px-4">NAMA TOKO</th>
                  <th className="py-3 px-4 whitespace-nowrap">KODE LOGIN</th>
                  <th className="py-3 px-4 text-center">TRANSAKSI SELESAI LELANG</th>
                  <th className="py-3 px-4 text-center">TRANSAKSI SELESAI MARKETPLACE</th>
                  <th className="py-3 px-4 text-right">TOTAL TRANSAKSI SELESAI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/80 text-xs">
                {userRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-neutral-500">
                      {isLoading ? 'Memuat data monitoring...' : 'Tidak ada akun user yang cocok.'}
                    </td>
                  </tr>
                ) : (
                  userRows.map((row, index) => (
                    <tr
                      key={row.userId}
                      onClick={() => handleOpenUserDetail(row.userId)}
                      className="hover:bg-neutral-900/60 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 font-mono text-neutral-400">{index + 1}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>{row.namaToko}</span>
                          {row.isBlacklisted && (
                            <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[9px] font-bold">
                              Blacklist
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          {row.name} · {row.role}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-400 whitespace-nowrap">
                        {row.uniqueCode || '-'}
                      </td>
                      <td className="py-3 px-4 text-center font-mono font-bold text-emerald-400">
                        {row.lelangSuccess}
                      </td>
                      <td className="py-3 px-4 text-center font-mono font-bold text-emerald-400">
                        {row.marketplaceSuccess}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <span className="text-[11px] text-neutral-300 font-mono">
                            Penjual: <strong className="text-white">{row.sellerTotalSuccess}</strong>
                            <span className="text-neutral-600 mx-1">|</span>
                            Pembeli: <strong className="text-neutral-200">{row.buyerTotalSuccess}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenUserDetail(row.userId);
                            }}
                            className="p-1.5 rounded-lg bg-neutral-900 border border-neutral-800 hover:border-emerald-500/40 text-neutral-400 hover:text-emerald-400 cursor-pointer"
                            title="Lihat Detail Transaksi"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* TAB B: Monitoring Transaksi Marketplace & Lelang */
        <div className="space-y-3">
          {filteredTransactions.length === 0 ? (
            <div className="p-10 text-center rounded-2xl bg-neutral-950/80 border border-neutral-800 text-xs text-neutral-400">
              Tidak ada transaksi tercatat pada filter ini.
            </div>
          ) : (
            filteredTransactions.map((tx) => {
              const isMarketplace = tx.sourceType === 'marketplace';
              const marketplaceBadgeLabel = isMarketplace
                ? tx.sellerDecision === 'accepted'
                  ? 'Pesanan Diterima'
                  : tx.sellerDecision === 'rejected' || tx.sellerOrderStatus === 'cancelled' || tx.status === 'cancelled'
                  ? 'Pesanan Ditolak'
                  : tx.isSuccess || tx.sellerOrderStatus === 'completed'
                  ? 'Selesai'
                  : 'Pesanan Baru'
                : tx.statusLabel;

              const paymentMethodLabel =
                tx.paymentMethod === 'bank'
                  ? isMarketplace
                    ? `Transfer Bank ${tx.sellerBankAccount?.bankName || tx.paymentBankName || 'Penjual'}`
                    : `Transfer Bank ${tx.paymentBankName || 'Rekber'}`
                  : tx.paymentMethod === 'qris'
                  ? isMarketplace
                    ? `QRIS ${tx.sellerQrisInfo?.merchantName || 'Penjual'}`
                    : 'QRIS Dinamis Rekber'
                  : 'Belum dipilih';

              return (
                <div
                  key={tx.orderId}
                  className="p-4 rounded-2xl bg-neutral-950/90 border border-neutral-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-white">#{tx.orderId}</span>
                      {tx.transactionId && (
                        <span className="font-mono text-[10px] text-neutral-400">({tx.transactionId})</span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          tx.sourceType === 'lelang'
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        }`}
                      >
                        {tx.sourceLabel}
                      </span>
                      {(!isMarketplace || tx.paymentStatus === 'paid') && (
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            tx.paymentStatus === 'paid'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {tx.paymentStatus === 'paid' ? 'Terbayar' : 'Menunggu Pembayaran'}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          tx.isSuccess
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : tx.status === 'cancelled' || tx.status === 'expired' || tx.status === 'refunded'
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                            : 'bg-neutral-800 text-neutral-300 border-neutral-700'
                        }`}
                      >
                        {marketplaceBadgeLabel}
                      </span>
                    </div>

                    <p className="text-xs text-neutral-300 truncate">
                      {tx.geckoNames.length > 0 ? tx.geckoNames.join(', ') : 'Unit Gecko'} ·{' '}
                      <span className="text-emerald-400 font-semibold font-mono">
                        Rp {tx.totalAmount.toLocaleString('id-ID')}
                      </span>
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-neutral-400">
                      <span>
                        Harga: <strong className="text-neutral-200 font-mono">Rp {tx.subtotal.toLocaleString('id-ID')}</strong>
                      </span>
                      <span>
                        Ongkir: <strong className="text-neutral-200 font-mono">Rp {tx.shippingFee.toLocaleString('id-ID')}</strong>
                      </span>
                      {tx.rekberFee > 0 && (
                        <span>
                          Rekber: <strong className="text-neutral-200 font-mono">Rp {tx.rekberFee.toLocaleString('id-ID')}</strong>
                        </span>
                      )}
                      <span>
                        Metode: <strong className="text-emerald-300">{paymentMethodLabel}</strong>
                      </span>
                      <span>
                        Waktu:{' '}
                        <strong className="text-neutral-300">
                          {new Date(tx.createdAt).toLocaleString('id-ID', {
                            dateStyle: 'short',
                            timeStyle: 'short'
                          })}
                        </strong>
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      Penjual: <strong className="text-neutral-200">{tx.sellerFarmName}</strong> · Pembeli:{' '}
                      <strong className="text-neutral-200">{tx.buyerName}</strong>
                    </p>

                    {isMarketplace && tx.sellerBankAccount && (
                      <div className="mt-1 p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800 text-[11px] space-y-1">
                        <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                          <Building2 className="w-3 h-3" />
                          <span>Rekening Penjual (Marketplace)</span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-neutral-300">
                          <span>
                            Bank: <strong className="text-white">{tx.sellerBankAccount.bankName}</strong>
                          </span>
                          <span>
                            No. Rekening:{' '}
                            <strong className="font-mono text-emerald-400">{tx.sellerBankAccount.accountNumber}</strong>
                          </span>
                          <span>
                            Pemilik: <strong className="text-white">{tx.sellerBankAccount.accountHolder}</strong>
                          </span>
                        </div>
                      </div>
                    )}

                    {isMarketplace && tx.sellerQrisInfo && (
                      <div className="mt-1 p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800 text-[11px] space-y-1">
                        <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                          <QrCode className="w-3 h-3" />
                          <span>QRIS Penjual (Marketplace)</span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-neutral-300">
                          <span>
                            Merchant: <strong className="text-white">{tx.sellerQrisInfo.merchantName}</strong>
                          </span>
                          <span>
                            ID Merchant: <strong className="font-mono text-emerald-400">{tx.sellerQrisInfo.merchantId}</strong>
                          </span>
                        </div>
                      </div>
                    )}

                    {!isMarketplace && tx.paymentMethod === 'bank' && tx.receivingAccount && (
                      <div className="mt-1 p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800 text-[11px] space-y-1">
                        <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                          <Building2 className="w-3 h-3" />
                          <span>Rekening Tujuan (Penerima GeckoHub.Id)</span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-neutral-300">
                          <span>
                            Bank: <strong className="text-white">{tx.receivingAccount.bank}</strong>
                          </span>
                          <span>
                            No. Rekening:{' '}
                            <strong className="font-mono text-emerald-400">{tx.receivingAccount.number}</strong>
                          </span>
                          <span>
                            Pemilik: <strong className="text-white">{tx.receivingAccount.holder}</strong>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setSelectedTxDetail(tx)}
                      className="px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-700 hover:border-emerald-500/40 text-xs font-semibold text-neutral-200 hover:text-emerald-400 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Detail</span>
                    </button>

                    {!isMarketplace && (
                      <select
                        value={
                          tx.status === 'cancelled' || tx.status === 'expired' || tx.status === 'refunded'
                            ? tx.status
                            : String(tx.step)
                        }
                        disabled={updatingOrderId === tx.orderId}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === 'cancelled' || val === 'expired' || val === 'refunded') {
                            handleUpdateTransactionStatus(tx.orderId, { status: val });
                          } else {
                            const stepNum = Number(val);
                            handleUpdateTransactionStatus(tx.orderId, {
                              step: stepNum,
                              status: stepNum === 6 ? 'completed' : undefined
                            });
                          }
                        }}
                        className="px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer disabled:opacity-50"
                      >
                        {REKBER_STEPS.map((s) => (
                          <option key={s.id} value={String(s.id)}>
                            Step {s.id}: {s.label}
                          </option>
                        ))}
                        <option value="cancelled">Dibatalkan</option>
                        <option value="expired">Kadaluarsa</option>
                        <option value="refunded">Refund / Dana Dikembalikan</option>
                      </select>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Detail Modal Per User */}
      {(selectedUserDetail || isLoadingDetail) && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-neutral-900 border border-neutral-700 rounded-2xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
            <div className="p-4 sm:p-5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between">
              <div>
                <h4 className="text-sm sm:text-base font-black text-white">
                  {isLoadingDetail ? 'Memuat Detail User...' : selectedUserDetail?.user.namaToko}
                </h4>
                {selectedUserDetail && (
                  <p className="text-xs text-neutral-400">
                    @{selectedUserDetail.user.username} · {selectedUserDetail.user.name} ·{' '}
                    {selectedUserDetail.user.location}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserDetail(null)}
                className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedUserDetail && (
              <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
                {(() => {
                  const rep = getSellerReputationInfo(
                    selectedUserDetail.user.sellerTotalSuccess,
                    selectedUserDetail.user.rating
                  );
                  return (
                    <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between gap-3">
                      <div className="space-y-0.5 text-xs">
                        <div className="text-neutral-400">
                          Total Sukses: <strong className="text-white font-mono">{selectedUserDetail.user.totalSuccess}</strong>
                        </div>
                        <div className="text-neutral-400">
                          Sebagai Penjual:{' '}
                          <strong className="text-emerald-400 font-mono">
                            {selectedUserDetail.user.sellerTotalSuccess}
                          </strong>{' '}
                          (Lelang {selectedUserDetail.user.sellerLelangSuccess} · Marketplace{' '}
                          {selectedUserDetail.user.sellerMarketplaceSuccess})
                        </div>
                        <div className="text-neutral-400">
                          Sebagai Pembeli:{' '}
                          <strong className="text-neutral-200 font-mono">
                            {selectedUserDetail.user.buyerTotalSuccess}
                          </strong>
                        </div>
                      </div>
                      {rep.currentTier && (
                        <div className="flex items-center gap-2">
                          <SellerBadgeEmblem tierId={rep.currentTier.id} className="w-9 h-9" />
                          <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${rep.currentTier.pillClass}`}>
                            {rep.currentTier.shortLabel}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="space-y-2">
                  <h5 className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                    Riwayat Transaksi ({selectedUserDetail.history.length})
                  </h5>
                  {selectedUserDetail.history.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-6 text-center bg-neutral-950/60 rounded-xl border border-neutral-800">
                      Belum ada riwayat transaksi pada periode ini.
                    </p>
                  ) : (
                    selectedUserDetail.history.map((item) => (
                      <div
                        key={item.orderId}
                        className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-white">{item.orderId}</span>
                            {item.paymentMethod && (
                              <span className="px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-700 text-[10px] font-semibold text-neutral-200">
                                {item.paymentMethod === 'bank'
                                  ? `Transfer ${item.paymentBankName || 'Bank'}`
                                  : 'QRIS Dinamis'}
                              </span>
                            )}
                            {item.paymentStatus === 'paid' && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
                                Terbayar
                              </span>
                            )}
                          </div>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                            {item.userRoleInTx} · {item.sourceLabel}
                          </span>
                        </div>
                        <div className="text-neutral-300">
                          {item.geckoNames.join(', ') || 'Unit Gecko'} —{' '}
                          <strong className="text-emerald-400 font-mono">
                            Rp {item.totalAmount.toLocaleString('id-ID')}
                          </strong>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-neutral-400 font-mono">
                          <span>Barang: Rp {item.subtotal.toLocaleString('id-ID')}</span>
                          <span>Ongkir: Rp {item.shippingFee.toLocaleString('id-ID')}</span>
                          {item.rekberFee > 0 && <span>Rekber: Rp {item.rekberFee.toLocaleString('id-ID')}</span>}
                          {item.serviceFee > 0 && <span>Layanan: Rp {item.serviceFee.toLocaleString('id-ID')}</span>}
                          {item.paymentGatewayRef && <span>Ref: {item.paymentGatewayRef}</span>}
                        </div>
                        <div className="text-[11px] text-neutral-400">{item.statusLabel}</div>

                        {/* Rekening Tujuan Pembayaran (Konfigurasi Penerima GeckoHub.Id) */}
                        {item.paymentMethod === 'bank' && item.receivingAccount && (
                          <div className="mt-1.5 p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800 space-y-1">
                            <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                              <Building2 className="w-3 h-3" />
                              <span>Rekening Tujuan (Penerima GeckoHub.Id)</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px]">
                              <div>
                                <span className="text-neutral-400 block text-[10px]">Nama Bank</span>
                                <strong className="text-white">{item.receivingAccount.bank}</strong>
                              </div>
                              <div>
                                <span className="text-neutral-400 block text-[10px]">Nomor Rekening</span>
                                <strong className="font-mono text-emerald-400">{item.receivingAccount.number}</strong>
                              </div>
                              <div>
                                <span className="text-neutral-400 block text-[10px]">Nama Pemilik Rekening</span>
                                <strong className="text-neutral-200">{item.receivingAccount.holder}</strong>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Rekening Pengirim (Data Pribadi Pengguna - Terpisah & Hanya Tampil dengan Dasar Verifikasi) */}
                        {item.hasSenderAccount && (
                          <div className="pt-1">
                            {verifiedSendersByOrder[item.orderId] ? (
                              <div className="p-2.5 rounded-xl bg-amber-950/25 border border-amber-500/35 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1">
                                    <ShieldCheck className="w-3 h-3" />
                                    <span>Rekening Pengirim (Data Pribadi · Terverifikasi Admin)</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleHideSenderAccount(item.orderId)}
                                    className="text-[10px] text-neutral-400 hover:text-white flex items-center gap-1 cursor-pointer"
                                  >
                                    <EyeOff className="w-3 h-3" />
                                    <span>Sembunyikan</span>
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px]">
                                  <div>
                                    <span className="text-neutral-400 block text-[10px]">Nama Bank</span>
                                    <strong className="text-white">
                                      {verifiedSendersByOrder[item.orderId].senderAccount.bankName || '-'}
                                    </strong>
                                  </div>
                                  <div>
                                    <span className="text-neutral-400 block text-[10px]">Nomor Rekening</span>
                                    <strong className="font-mono text-amber-300">
                                      {verifiedSendersByOrder[item.orderId].senderAccount.accountNumber || '-'}
                                    </strong>
                                  </div>
                                  <div>
                                    <span className="text-neutral-400 block text-[10px]">Nama Pemilik Rekening</span>
                                    <strong className="text-neutral-200">
                                      {verifiedSendersByOrder[item.orderId].senderAccount.accountHolder || '-'}
                                    </strong>
                                  </div>
                                </div>
                                <div className="text-[10px] text-neutral-400">
                                  Dasar verifikasi:{' '}
                                  <span className="text-neutral-200">
                                    {verifiedSendersByOrder[item.orderId].log.basis}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="text-[10px] text-neutral-500 flex items-center gap-1">
                                    <Lock className="w-3 h-3" />
                                    <span>Rekening pribadi pengirim dilindungi</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenSenderVerification(item.orderId)}
                                    className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-[10px] font-semibold text-amber-300 cursor-pointer"
                                  >
                                    {verifyingOrderId === item.orderId
                                      ? 'Batal Verifikasi'
                                      : 'Lihat Rekening Pengirim (Verifikasi Admin)'}
                                  </button>
                                </div>

                                {verifyingOrderId === item.orderId && (
                                  <div className="p-2.5 rounded-xl bg-neutral-900 border border-amber-500/30 space-y-2">
                                    <div>
                                      <label className="block text-[10px] font-semibold text-neutral-300 mb-1">
                                        Dasar Verifikasi (Wajib)
                                      </label>
                                      <select
                                        value={verificationBasisInput}
                                        onChange={(e) => setVerificationBasisInput(e.target.value)}
                                        className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-[11px] text-white focus:outline-none focus:border-amber-500"
                                      >
                                        <option value="Verifikasi kecocokan mutasi transfer masuk">
                                          Verifikasi kecocokan mutasi transfer masuk
                                        </option>
                                        <option value="Verifikasi pengembalian dana (refund) ke pengirim">
                                          Verifikasi pengembalian dana (refund) ke pengirim
                                        </option>
                                        <option value="Investigasi selisih nominal / sengketa pembayaran">
                                          Investigasi selisih nominal / sengketa pembayaran
                                        </option>
                                      </select>
                                    </div>
                                    <input
                                      type="text"
                                      value={verificationNoteInput}
                                      onChange={(e) => setVerificationNoteInput(e.target.value)}
                                      placeholder="Catatan tambahan (opsional)"
                                      className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-[11px] text-white placeholder-neutral-500 focus:outline-none focus:border-amber-500"
                                    />
                                    {verificationError && (
                                      <div className="text-[10px] text-rose-400">{verificationError}</div>
                                    )}
                                    <div className="flex justify-end">
                                      <button
                                        type="button"
                                        disabled={isSubmittingVerification}
                                        onClick={() => void handleConfirmVerifySender(item.orderId)}
                                        className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-[10px] font-bold cursor-pointer disabled:opacity-50"
                                      >
                                        {isSubmittingVerification
                                          ? 'Memverifikasi...'
                                          : 'Tampilkan Rekening Pengirim'}
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Detail Modal Per Transaksi */}
      {selectedTxDetail && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setSelectedTxDetail(null)}
        >
          <div
            className="w-full max-w-xl bg-neutral-900 border border-neutral-700 rounded-2xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between">
              <div>
                <h4 className="text-sm sm:text-base font-black text-white">
                  Detail Transaksi #{selectedTxDetail.orderId}
                </h4>
                <p className="text-xs text-neutral-400">
                  {selectedTxDetail.transactionId || `TRX-${selectedTxDetail.orderId}`} · {selectedTxDetail.sourceLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTxDetail(null)}
                className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                <div>
                  <span className="text-[10px] text-neutral-400 block">Pembeli</span>
                  <strong className="text-white">{selectedTxDetail.buyerName}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 block">Penjual</span>
                  <strong className="text-emerald-300">{selectedTxDetail.sellerFarmName}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 block">Status Pembayaran</span>
                  <strong className={selectedTxDetail.paymentStatus === 'paid' ? 'text-emerald-400' : 'text-amber-300'}>
                    {selectedTxDetail.paymentStatus === 'paid' ? 'Terbayar' : 'Menunggu Pembayaran'}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 block">Status Transaksi</span>
                  <strong className="text-white">
                    {selectedTxDetail.sourceType === 'marketplace'
                      ? selectedTxDetail.sellerDecision === 'accepted'
                        ? 'Pesanan Diterima'
                        : selectedTxDetail.sellerDecision === 'rejected' || selectedTxDetail.sellerOrderStatus === 'cancelled'
                        ? 'Pesanan Ditolak'
                        : getMarketplaceOrderStatusLabel(selectedTxDetail.sellerOrderStatus)
                      : selectedTxDetail.statusLabel}
                  </strong>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
                <div className="text-[11px] font-bold text-neutral-300">Produk &amp; Rincian Nominal</div>
                <p className="text-neutral-300">{selectedTxDetail.geckoNames.join(', ') || 'Unit Gecko'}</p>
                <div className="flex justify-between text-neutral-400">
                  <span>Harga Produk</span>
                  <span className="font-mono text-neutral-200">Rp {selectedTxDetail.subtotal.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between text-neutral-400">
                  <span>Ongkos Kirim</span>
                  <span className="font-mono text-neutral-200">Rp {selectedTxDetail.shippingFee.toLocaleString('id-ID')}</span>
                </div>
                {selectedTxDetail.rekberFee > 0 && (
                  <div className="flex justify-between text-neutral-400">
                    <span>Biaya Rekber</span>
                    <span className="font-mono text-neutral-200">Rp {selectedTxDetail.rekberFee.toLocaleString('id-ID')}</span>
                  </div>
                )}
                <div className="pt-1.5 border-t border-neutral-800 flex justify-between font-bold text-white">
                  <span>Total Pembayaran</span>
                  <span className="font-mono text-emerald-400">
                    Rp {selectedTxDetail.totalAmount.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>

              {selectedTxDetail.sellerBankAccount && (
                <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                  <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                    Rekening Tujuan Penjual (Marketplace)
                  </div>
                  <div className="text-neutral-200">
                    {selectedTxDetail.sellerBankAccount.bankName} ·{' '}
                    <span className="font-mono text-emerald-400">{selectedTxDetail.sellerBankAccount.accountNumber}</span>{' '}
                    · a.n. {selectedTxDetail.sellerBankAccount.accountHolder}
                  </div>
                </div>
              )}

              {selectedTxDetail.sellerQrisInfo && (
                <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                  <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                    QRIS Penjual (Marketplace)
                  </div>
                  <div className="text-neutral-200">
                    {selectedTxDetail.sellerQrisInfo.merchantName} · ID:{' '}
                    <span className="font-mono text-emerald-400">{selectedTxDetail.sellerQrisInfo.merchantId}</span>
                  </div>
                </div>
              )}

              {selectedTxDetail.receivingAccount && selectedTxDetail.sourceType === 'lelang' && (
                <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                  <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                    Rekening Tujuan (Rekber GeckoHub.Id)
                  </div>
                  <div className="text-neutral-200">
                    {selectedTxDetail.receivingAccount.bank} ·{' '}
                    <span className="font-mono text-emerald-400">{selectedTxDetail.receivingAccount.number}</span> ·{' '}
                    {selectedTxDetail.receivingAccount.holder}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider">
                  Riwayat Perubahan Status
                </div>
                {Array.isArray(selectedTxDetail.statusHistory) && selectedTxDetail.statusHistory.length > 0 ? (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {selectedTxDetail.statusHistory.map((h) => (
                      <div
                        key={h.id}
                        className="p-2.5 rounded-lg bg-neutral-950 border border-neutral-800 flex items-start justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                            <Clock className="w-3 h-3" />
                            <span>{h.label}</span>
                          </div>
                          <div className="text-[11px] text-neutral-400">
                            Oleh: {h.actorName} ({h.actorRole})
                            {h.note ? ` · ${h.note}` : ''}
                          </div>
                        </div>
                        <span className="text-[10px] text-neutral-500 whitespace-nowrap">
                          {new Date(h.timestamp).toLocaleString('id-ID', {
                            dateStyle: 'short',
                            timeStyle: 'short'
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-neutral-500">
                    Dibuat pada {new Date(selectedTxDetail.createdAt).toLocaleString('id-ID')}.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
