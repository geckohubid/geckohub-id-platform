import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Edit3,
  History,
  Layers,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  X
} from 'lucide-react';
import {
  RekberRateHistoryEntry,
  RekberRateTier,
  formatRekberCurrency,
  formatRekberPriceRange
} from '../types/rekberRate';
import {
  RekberReceivingAccount,
  createDefaultReceivingAccounts
} from '../utils/rekberPricing';
import {
  fetchAdminReceivingAccounts,
  updateAdminReceivingAccounts
} from '../utils/rekberPaymentApi';

interface AdminRekberRatesViewProps {
  adminToken: string;
}

function sanitizeDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

function formatNumberInput(raw: string): string {
  const digits = sanitizeDigits(raw);
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

function parseNumberInput(raw: string): number {
  const digits = sanitizeDigits(raw);
  if (!digits) return NaN;
  return Number(digits);
}

function formatActionLabel(action: RekberRateHistoryEntry['action']): {
  label: string;
  className: string;
} {
  switch (action) {
    case 'create':
      return {
        label: 'Tambah',
        className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      };
    case 'update':
      return {
        label: 'Edit',
        className: 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      };
    case 'toggle_status':
      return {
        label: 'Status',
        className: 'bg-sky-500/15 text-sky-300 border-sky-500/30'
      };
    case 'delete':
      return {
        label: 'Hapus',
        className: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
      };
    default:
      return {
        label: action,
        className: 'bg-neutral-800 text-neutral-300 border-neutral-700'
      };
  }
}

export const AdminRekberRatesView: React.FC<AdminRekberRatesViewProps> = ({
  adminToken
}) => {
  const [tiers, setTiers] = useState<RekberRateTier[]>([]);
  const [history, setHistory] = useState<RekberRateHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Add / Edit Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTier, setEditingTier] = useState<RekberRateTier | null>(null);
  const [minPriceInput, setMinPriceInput] = useState('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const [isUnlimitedMax, setIsUnlimitedMax] = useState(false);
  const [feeInput, setFeeInput] = useState('');
  const [isActiveInput, setIsActiveInput] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);

  // Delete confirmation & status toggle loading
  const [confirmDeleteTier, setConfirmDeleteTier] = useState<RekberRateTier | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Test Price Simulator
  const [testPriceInput, setTestPriceInput] = useState('1.500.000');

  // Konfigurasi Rekening Penerima Milik GeckoHub.Id
  const [receivingAccounts, setReceivingAccounts] = useState<RekberReceivingAccount[]>(() =>
    createDefaultReceivingAccounts()
  );
  const [isSavingAccounts, setIsSavingAccounts] = useState(false);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg(null);
    setTimeout(() => {
      setSuccessMsg((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const notifyCheckoutRatesChanged = () => {
    window.dispatchEvent(new CustomEvent('rekber_rates_updated'));
  };

  const fetchRates = useCallback(async (options?: { manual?: boolean }) => {
    if (!adminToken) return;
    setIsLoading(true);
    setErrorMsg(null);
    if (options?.manual) {
      setSuccessMsg(null);
    }
    try {
      const [ratesRes, banksRes] = await Promise.all([
        fetch(`/api/admin/rekber-rates?_ts=${Date.now()}`, {
          headers: { 'x-admin-token': adminToken },
          cache: 'no-store'
        }),
        fetchAdminReceivingAccounts(adminToken).catch(() => null)
      ]);
      const data = await ratesRes.json();
      if (!ratesRes.ok || !data.success) {
        throw new Error(data.error || 'Gagal memuat daftar tarif Rekber.');
      }
      setTiers(Array.isArray(data.tiers) ? data.tiers : []);
      setHistory(Array.isArray(data.history) ? data.history : []);
      if (banksRes?.success && Array.isArray(banksRes.bankAccounts)) {
        setReceivingAccounts(banksRes.bankAccounts);
      }
      if (options?.manual) {
        notifyCheckoutRatesChanged();
        showSuccess('Daftar tarif Rekber dan rekening penerima berhasil dimuat ulang.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memuat daftar tarif Rekber.');
    } finally {
      setIsLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    fetchRates();
  }, [fetchRates]);

  const handleSaveReceivingAccounts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || isSavingAccounts) return;
    setIsSavingAccounts(true);
    setErrorMsg(null);
    try {
      const res = await updateAdminReceivingAccounts(
        adminToken,
        receivingAccounts.map((acc) => ({
          bank: acc.bank,
          number: acc.number,
          holder: acc.holder,
          isActive: acc.isActive
        }))
      );
      if (!res.success || !res.bankAccounts) {
        setErrorMsg(res.error || 'Gagal menyimpan konfigurasi rekening penerima GeckoHub.Id.');
        return;
      }
      setReceivingAccounts(res.bankAccounts);
      window.dispatchEvent(new CustomEvent('rekber_banks_updated'));
      showSuccess('Konfigurasi rekening tujuan (penerima) GeckoHub.Id berhasil disimpan.');
    } catch {
      setErrorMsg('Gagal terhubung ke server saat menyimpan rekening penerima.');
    } finally {
      setIsSavingAccounts(false);
    }
  };

  const openCreateForm = () => {
    setEditingTier(null);
    setMinPriceInput('');
    setMaxPriceInput('');
    setIsUnlimitedMax(false);
    setFeeInput('');
    setIsActiveInput(true);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (tier: RekberRateTier) => {
    setEditingTier(tier);
    setMinPriceInput(Number(tier.minPrice).toLocaleString('id-ID'));
    if (tier.maxPrice === null || tier.maxPrice === undefined) {
      setMaxPriceInput('');
      setIsUnlimitedMax(true);
    } else {
      setMaxPriceInput(Number(tier.maxPrice).toLocaleString('id-ID'));
      setIsUnlimitedMax(false);
    }
    setFeeInput(Number(tier.fee).toLocaleString('id-ID'));
    setIsActiveInput(Boolean(tier.isActive));
    setFormError(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingTier(null);
    setFormError(null);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedMin = parseNumberInput(minPriceInput);
    const parsedMax = isUnlimitedMax
      ? null
      : maxPriceInput.trim() === ''
      ? null
      : parseNumberInput(maxPriceInput);
    const parsedFee = parseNumberInput(feeInput);

    if (Number.isNaN(parsedMin) || parsedMin < 0) {
      setFormError('Harga Minimum (Rp) wajib diisi dengan angka >= 0.');
      return;
    }

    if (!isUnlimitedMax && maxPriceInput.trim() !== '') {
      if (Number.isNaN(parsedMax as number) || (parsedMax as number) < 0) {
        setFormError('Harga Maksimum (Rp) harus berupa angka >= 0 atau kosongkan untuk tanpa batas atas.');
        return;
      }
      if ((parsedMax as number) < parsedMin) {
        setFormError('Harga Maksimum harus lebih besar dari atau sama dengan Harga Minimum.');
        return;
      }
    }

    if (Number.isNaN(parsedFee) || parsedFee < 0) {
      setFormError('Biaya Rekber (Rp) wajib diisi dengan angka >= 0.');
      return;
    }

    setIsSubmittingForm(true);
    try {
      const url = editingTier
        ? `/api/admin/rekber-rates/${editingTier.id}`
        : '/api/admin/rekber-rates';
      const method = editingTier ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          minPrice: parsedMin,
          maxPrice: parsedMax,
          fee: parsedFee,
          isActive: isActiveInput
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setFormError(data.error || 'Gagal menyimpan tingkatan tarif Rekber.');
        return;
      }

      setTiers(Array.isArray(data.tiers) ? data.tiers : []);
      setHistory(Array.isArray(data.history) ? data.history : []);
      closeForm();
      notifyCheckoutRatesChanged();
      showSuccess(
        editingTier
          ? 'Perubahan tarif Rekber berhasil disimpan dan langsung berlaku untuk transaksi baru.'
          : 'Tingkatan tarif Rekber baru berhasil ditambahkan.'
      );
    } catch (err: any) {
      setFormError(err?.message || 'Terjadi kesalahan saat menyimpan tarif Rekber.');
    } finally {
      setIsSubmittingForm(false);
    }
  };

  const handleToggleStatus = async (tier: RekberRateTier) => {
    setTogglingId(tier.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/rekber-rates/${tier.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({ isActive: !tier.isActive })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal memperbarui status tarif Rekber.');
      }

      setTiers(Array.isArray(data.tiers) ? data.tiers : []);
      setHistory(Array.isArray(data.history) ? data.history : []);
      notifyCheckoutRatesChanged();
      showSuccess(
        `Tarif ${formatRekberPriceRange(tier.minPrice, tier.maxPrice)} sekarang ${
          !tier.isActive ? 'Aktif' : 'Nonaktif'
        }.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memperbarui status tarif Rekber.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTier) return;
    setIsDeletingId(confirmDeleteTier.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/rekber-rates/${confirmDeleteTier.id}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal menghapus tingkatan tarif Rekber.');
      }

      setTiers(Array.isArray(data.tiers) ? data.tiers : []);
      setHistory(Array.isArray(data.history) ? data.history : []);
      const removedLabel = formatRekberPriceRange(confirmDeleteTier.minPrice, confirmDeleteTier.maxPrice);
      setConfirmDeleteTier(null);
      notifyCheckoutRatesChanged();
      showSuccess(`Tingkatan tarif ${removedLabel} berhasil dihapus.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menghapus tingkatan tarif Rekber.');
    } finally {
      setIsDeletingId(null);
    }
  };

  const activeTiersCount = tiers.filter((t) => t.isActive).length;
  const parsedTestPrice = Math.max(0, parseNumberInput(testPriceInput) || 0);
  const simulatedMatchedTier =
    tiers.find(
      (t) =>
        t.isActive &&
        parsedTestPrice >= t.minPrice &&
        (t.maxPrice === null || parsedTestPrice <= t.maxPrice)
    ) || null;

  return (
    <div className="space-y-6 pb-8">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-neutral-950/70 border border-neutral-800 rounded-2xl p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
              Daftar Tarif Rekber
            </h3>
          </div>
          <p className="text-xs text-neutral-400 text-justify">
            Kelola tingkatan biaya Rekber berdasarkan rentang harga gecko. Perubahan tarif aktif langsung berlaku pada transaksi baru.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void fetchRates({ manual: true })}
            disabled={isLoading}
            className="px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'Memuat...' : 'Muat Ulang'}</span>
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-neutral-950 text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tarif Rekber</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-neutral-950/80 border border-neutral-800 p-4 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider">
              Total Tingkatan
            </span>
            <p className="text-xl sm:text-2xl font-black text-white font-mono mt-0.5">
              {tiers.length}
            </p>
          </div>
          <Layers className="w-5 h-5 text-neutral-400" />
        </div>

        <div className="bg-neutral-950/80 border border-neutral-800 p-4 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-emerald-400 uppercase tracking-wider">
              Tarif Aktif
            </span>
            <p className="text-xl sm:text-2xl font-black text-emerald-400 font-mono mt-0.5">
              {activeTiersCount}
            </p>
          </div>
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
        </div>
      </div>

      {/* Feedback Banners */}
      {successMsg && (
        <div className="p-3.5 bg-emerald-950/70 border border-emerald-500/50 rounded-xl text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 bg-rose-950/70 border border-rose-500/50 rounded-xl text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Add / Edit Form Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={closeForm}
        >
          <div
            className="bg-neutral-900 border border-emerald-500/40 rounded-2xl p-4 sm:p-6 max-w-xl w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div>
                <h4 className="text-sm sm:text-base font-black text-white">
                  {editingTier ? 'Edit Tarif Rekber' : 'Tambah Tarif Rekber'}
                </h4>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Pastikan rentang harga tarif aktif tidak tumpang tindih dengan tingkatan aktif lainnya.
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white cursor-pointer"
                aria-label="Tutup Form Tarif"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    Harga Minimum (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={minPriceInput}
                    onChange={(e) => setMinPriceInput(formatNumberInput(e.target.value))}
                    placeholder="Contoh: 500.000"
                    className="w-full px-3 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-neutral-300">
                      Harga Maksimum (Rp)
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-neutral-400 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isUnlimitedMax}
                        onChange={(e) => {
                          setIsUnlimitedMax(e.target.checked);
                          if (e.target.checked) setMaxPriceInput('');
                        }}
                        className="rounded border-neutral-700 bg-neutral-950 text-emerald-500 focus:ring-emerald-500"
                      />
                      <span>Tanpa batas (≥)</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    disabled={isUnlimitedMax}
                    value={isUnlimitedMax ? '' : maxPriceInput}
                    onChange={(e) => setMaxPriceInput(formatNumberInput(e.target.value))}
                    placeholder={isUnlimitedMax ? 'Tidak terbatas (≥ Min)' : 'Contoh: 999.999'}
                    className="w-full px-3 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    Biaya Rekber (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={feeInput}
                    onChange={(e) => setFeeInput(formatNumberInput(e.target.value))}
                    placeholder="Contoh: 15.000"
                    className="w-full px-3 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-neutral-300">Status Tarif:</span>
                  <div className="inline-flex rounded-xl bg-neutral-950 border border-neutral-800 p-1">
                    <button
                      type="button"
                      onClick={() => setIsActiveInput(true)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        isActiveInput
                          ? 'bg-emerald-500 text-neutral-950'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      Aktif
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsActiveInput(false)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        !isActiveInput
                          ? 'bg-neutral-700 text-white'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      Nonaktif
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeForm}
                    className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingForm}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold transition-all shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    {isSubmittingForm ? 'Menyimpan...' : 'Simpan Tarif'}
                  </button>
                </div>
              </div>

              {formError && (
                <div className="p-3 bg-rose-950/60 border border-rose-500/50 rounded-xl text-xs text-rose-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Main Table: Harga Gecko | Biaya Rekber | Aksi */}
      <div className="bg-neutral-950/80 border border-neutral-800 rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-white">Daftar Tarif Rekber</h4>
            <p className="text-[11px] text-neutral-400">
              Hanya tarif berstatus Aktif yang dihitung otomatis saat checkout transaksi.
            </p>
          </div>
          <span className="text-[11px] font-mono text-neutral-400">
            {activeTiersCount} aktif / {tiers.length} total
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-neutral-900/90 border-b border-neutral-800 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                <th className="py-3 px-4 sm:px-5">Harga Gecko</th>
                <th className="py-3 px-4 sm:px-5">Biaya Rekber</th>
                <th className="py-3 px-4 sm:px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/80 text-xs sm:text-sm">
              {tiers.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-10 text-center text-neutral-500 text-xs">
                    {isLoading ? 'Memuat data tarif Rekber...' : 'Belum ada tingkatan tarif Rekber.'}
                  </td>
                </tr>
              ) : (
                tiers.map((tier) => (
                  <tr
                    key={tier.id}
                    className={`transition-colors ${
                      tier.isActive
                        ? 'hover:bg-neutral-900/50'
                        : 'bg-neutral-950/50 opacity-65 hover:opacity-90'
                    }`}
                  >
                    <td className="py-3.5 px-4 sm:px-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-white font-mono">
                          {formatRekberPriceRange(tier.minPrice, tier.maxPrice)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                            tier.isActive
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                          }`}
                        >
                          {tier.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <div className="text-[11px] text-neutral-500 font-mono mt-0.5">
                        Min {formatRekberCurrency(tier.minPrice)} · Maks{' '}
                        {tier.maxPrice === null ? 'Tanpa Batas' : formatRekberCurrency(tier.maxPrice)}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 sm:px-5 font-mono font-bold text-emerald-400 whitespace-nowrap">
                      {formatRekberCurrency(tier.fee)}
                    </td>

                    <td className="py-3.5 px-4 sm:px-5">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          disabled={togglingId === tier.id}
                          onClick={() => handleToggleStatus(tier)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                            tier.isActive
                              ? 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border-neutral-700'
                              : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                          }`}
                          title={tier.isActive ? 'Nonaktifkan tarif ini' : 'Aktifkan tarif ini'}
                        >
                          {togglingId === tier.id
                            ? '...'
                            : tier.isActive
                            ? 'Nonaktifkan'
                            : 'Aktifkan'}
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditForm(tier)}
                          className="px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-amber-300 border border-neutral-700 hover:border-amber-500/50 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTier(tier)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-300 border border-rose-800/80 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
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

      {/* Konfigurasi Rekening Penerima GeckoHub.Id (Dipisah dari Data Rekening Pengirim) */}
      <form
        onSubmit={handleSaveReceivingAccounts}
        className="bg-neutral-950/80 border border-neutral-800 rounded-2xl overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">
                Konfigurasi Rekening Tujuan Pembayaran (Penerima GeckoHub.Id)
              </h4>
              <p className="text-[11px] text-neutral-400">
                Rekening penerima resmi milik platform untuk metode Transfer Bank (terpisah dari data rekening pribadi pengirim).
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={isSavingAccounts}
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-60 shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSavingAccounts ? 'Menyimpan...' : 'Simpan Rekening Penerima'}</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {receivingAccounts.map((acc) => (
            <div
              key={acc.bank}
              className="p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">
                  Bank {acc.bank}
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-neutral-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={acc.isActive}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setReceivingAccounts((prev) =>
                        prev.map((item) =>
                          item.bank === acc.bank ? { ...item, isActive: checked } : item
                        )
                      );
                    }}
                    className="rounded border-neutral-700 bg-neutral-950 text-emerald-500 focus:ring-0"
                  />
                  <span>{acc.isActive ? 'Aktif' : 'Nonaktif'}</span>
                </label>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-neutral-400 mb-1">
                  Nomor Rekening Tujuan
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={acc.number}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    setReceivingAccounts((prev) =>
                      prev.map((item) =>
                        item.bank === acc.bank ? { ...item, number: digits } : item
                      )
                    );
                  }}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-neutral-400 mb-1">
                  Nama Pemilik Rekening
                </label>
                <input
                  type="text"
                  required
                  value={acc.holder}
                  onChange={(e) => {
                    const val = e.target.value;
                    setReceivingAccounts((prev) =>
                      prev.map((item) =>
                        item.bank === acc.bank ? { ...item, holder: val } : item
                      )
                    );
                  }}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          ))}
        </div>
      </form>

      {/* Checkout Simulation Helper (hidden) */}
      {false && (
      <div className="bg-neutral-950/70 border border-neutral-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h4 className="text-xs sm:text-sm font-bold text-white">Simulasi Perhitungan Checkout</h4>
          <p className="text-[11px] text-neutral-400">
            Uji nominal harga gecko untuk melihat biaya Rekber aktif yang tampil di checkout.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2">
            <span className="text-xs text-neutral-400">Rp</span>
            <input
              type="text"
              inputMode="numeric"
              value={testPriceInput}
              onChange={(e) => setTestPriceInput(formatNumberInput(e.target.value))}
              className="w-32 bg-transparent text-xs sm:text-sm font-mono text-white focus:outline-none"
            />
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs">
            <span className="text-neutral-400 mr-2">Biaya Rekber:</span>
            {simulatedMatchedTier ? (
              <span className="font-mono font-bold text-emerald-400">
                {formatRekberCurrency(simulatedMatchedTier?.fee ?? 0)}
              </span>
            ) : (
              <span className="font-semibold text-amber-300">
                Tidak tercakup (Rp0)
              </span>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Audit History List (hidden per UI config) */}
      {false && (
        <div className="bg-neutral-950/80 border border-neutral-800 rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-amber-400" />
              <h4 className="text-sm font-bold text-white">Riwayat Perubahan Tarif</h4>
            </div>
            <span className="text-[11px] font-mono text-neutral-400">
              {history.length} catatan
            </span>
          </div>

          {history.length === 0 ? (
            <div className="p-6 text-center text-xs text-neutral-500">
              Belum ada riwayat perubahan tarif Rekber yang tercatat.
            </div>
          ) : (
            <div className="divide-y divide-neutral-800/70 max-h-80 overflow-y-auto">
              {history.map((entry) => {
                const badge = formatActionLabel(entry.action);
                return (
                  <div key={entry.id} className="p-3.5 sm:px-5 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badge.className}`}>
                          {badge.label}
                        </span>
                        <span className="font-bold text-white">{entry.adminName}</span>
                        <span className="text-[11px] font-mono text-neutral-500">({entry.adminId})</span>
                      </div>
                      <span className="text-[11px] font-mono text-neutral-400">{entry.changedAtWib}</span>
                    </div>
                    <p className="text-neutral-300">{entry.summary}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteTier && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-neutral-900 border border-rose-600/70 rounded-2xl p-5 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-black text-white">Hapus Tingkatan Tarif</h4>
                <p className="text-xs text-neutral-400">Tindakan ini akan dicatat dalam riwayat admin.</p>
              </div>
            </div>

            <div className="p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs space-y-1">
              <div className="text-neutral-400">Rentang Harga Gecko:</div>
              <div className="text-white font-bold font-mono">
                {formatRekberPriceRange(confirmDeleteTier.minPrice, confirmDeleteTier.maxPrice)}
              </div>
              <div className="text-emerald-400 font-bold font-mono">
                Biaya Rekber: {formatRekberCurrency(confirmDeleteTier.fee)}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteTier(null)}
                disabled={isDeletingId !== null}
                className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeletingId !== null}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {isDeletingId ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
