import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Edit3,
  Trash2
} from 'lucide-react';
import { SellerInfo } from '../types/gecko';
import { RekberTransaction } from '../utils/rekberStorage';
import {
  MarketplaceOrderStatus,
  SUPPORTED_SELLER_BANKS,
  SellerBankAccount,
  SellerPaymentProfile,
  buildSellerDynamicQrisPayload
} from '../utils/sellerPaymentConfig';
import {
  hasConfiguredPaymentMethods,
  loadSellerPaymentProfileBackup
} from '../utils/sellerPaymentBackup';
import {
  addSellerBankAccount,
  authFromSellerInfo,
  deleteSellerBankAccount,
  deleteSellerQrisConfig,
  fetchSellerPaymentProfile,
  toggleSellerBankAccount,
  toggleSellerQrisConfig,
  updateSellerBankAccount,
  updateSellerMarketplaceOrderStatus,
  upsertSellerQrisConfig,
  verifySellerBankAccount,
  verifySellerQrisConfig
} from '../utils/sellerPaymentApi';

interface SellerPaymentSettingsSectionProps {
  seller: SellerInfo;
  currentBreeder?: SellerInfo | null;
}

export const SellerPaymentSettingsSection: React.FC<SellerPaymentSettingsSectionProps> = ({
  seller,
  currentBreeder
}) => {
  const sellerIdentifier = seller.uniqueCode || seller.farmName || seller.name;
  const auth = authFromSellerInfo(seller, currentBreeder);

  const [profile, setProfile] = useState<SellerPaymentProfile | null>(null);
  const [orders, setOrders] = useState<RekberTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Bank form state
  const [showBankForm, setShowBankForm] = useState(false);
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [bankNameInput, setBankNameInput] = useState<string>(SUPPORTED_SELLER_BANKS[0]);
  const [customBankName, setCustomBankName] = useState('');
  const [accountNumberInput, setAccountNumberInput] = useState('');
  const [accountHolderInput, setAccountHolderInput] = useState('');

  // QRIS form state
  const [showQrisForm, setShowQrisForm] = useState(false);
  const [merchantNameInput, setMerchantNameInput] = useState('');
  const [merchantIdInput, setMerchantIdInput] = useState('');
  const [previewQrDataUrl, setPreviewQrDataUrl] = useState<string | null>(null);

  // Order status loading state
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const notifySellerPaymentUpdated = (updatedProfile?: SellerPaymentProfile) => {
    window.dispatchEvent(
      new CustomEvent('seller_payment_profile_updated', {
        detail: updatedProfile
      })
    );
  };

  const showToast = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 3500);
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [profileRes, ordersRes] = await Promise.all([
        fetchSellerPaymentProfile(sellerIdentifier, auth),
        fetch(`/api/sellers/${encodeURIComponent(sellerIdentifier)}/marketplace-orders?_ts=${Date.now()}`, {
          headers: {
            ...(auth.uniqueCode ? { 'x-breeder-code': auth.uniqueCode } : {}),
            ...(auth.phone ? { 'x-breeder-phone': auth.phone } : {}),
            ...(auth.farmName ? { 'x-breeder-farm': auth.farmName } : {}),
            ...(auth.name ? { 'x-breeder-name': auth.name } : {})
          },
          cache: 'no-store'
        }).then((r) => r.json())
      ]);

      if (!profileRes.success || !profileRes.profile) {
        const cached = loadSellerPaymentProfileBackup({
          sellerId: sellerIdentifier,
          uniqueCode: auth.uniqueCode,
          farmName: auth.farmName,
          name: auth.name
        });
        if (cached && hasConfiguredPaymentMethods(cached)) {
          setProfile(cached);
          if (cached.qris) {
            setMerchantNameInput(cached.qris.merchantName);
            setMerchantIdInput(cached.qris.merchantId);
          }
        } else {
          setErrorMsg(profileRes.error || 'Gagal memuat pengaturan pembayaran toko.');
        }
      } else {
        setProfile(profileRes.profile);
        if (profileRes.profile.qris) {
          setMerchantNameInput(profileRes.profile.qris.merchantName);
          setMerchantIdInput(profileRes.profile.qris.merchantId);
        }
      }
      if (ordersRes?.success && Array.isArray(ordersRes.orders)) {
        setOrders(ordersRes.orders);
      }
    } catch {
      const cached = loadSellerPaymentProfileBackup({
        sellerId: sellerIdentifier,
        uniqueCode: auth.uniqueCode,
        farmName: auth.farmName,
        name: auth.name
      });
      if (cached && hasConfiguredPaymentMethods(cached)) {
        setProfile(cached);
        if (cached.qris) {
          setMerchantNameInput(cached.qris.merchantName);
          setMerchantIdInput(cached.qris.merchantId);
        }
      } else {
        setErrorMsg('Gagal terhubung ke server pengaturan pembayaran penjual.');
      }
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sellerIdentifier, auth.uniqueCode, auth.phone, auth.farmName]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    let active = true;
    const q = profile?.qris;
    if (!q?.merchantName || !q?.merchantId) {
      setPreviewQrDataUrl(null);
      return;
    }
    const samplePayload = buildSellerDynamicQrisPayload({
      merchantName: q.merchantName,
      merchantId: q.merchantId,
      orderId: 'PREVIEW-MP',
      amount: 100000
    });
    QRCode.toDataURL(samplePayload, { width: 180, margin: 1 })
      .then((url) => {
        if (active) setPreviewQrDataUrl(url);
      })
      .catch(() => {
        if (active) setPreviewQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [profile?.qris]);

  const resetBankForm = () => {
    setShowBankForm(false);
    setEditingBankId(null);
    setBankNameInput(SUPPORTED_SELLER_BANKS[0]);
    setCustomBankName('');
    setAccountNumberInput('');
    setAccountHolderInput('');
  };

  const handleOpenEditBank = (bank: SellerBankAccount) => {
    const isPreset = SUPPORTED_SELLER_BANKS.some((b) => b === bank.bankName);
    setEditingBankId(bank.id);
    setBankNameInput(isPreset ? bank.bankName : 'LAINNYA');
    setCustomBankName(isPreset ? '' : bank.bankName);
    setAccountNumberInput(bank.accountNumber);
    setAccountHolderInput(bank.accountHolder);
    setShowBankForm(true);
  };

  const handleSubmitBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const resolvedBankName = bankNameInput === 'LAINNYA' ? customBankName.trim() : bankNameInput;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = editingBankId
        ? await updateSellerBankAccount(
            sellerIdentifier,
            editingBankId,
            {
              bankName: resolvedBankName,
              accountNumber: accountNumberInput.replace(/\D/g, ''),
              accountHolder: accountHolderInput.trim()
            },
            auth
          )
        : await addSellerBankAccount(
            sellerIdentifier,
            {
              bankName: resolvedBankName,
              accountNumber: accountNumberInput.replace(/\D/g, ''),
              accountHolder: accountHolderInput.trim()
            },
            auth
          );
      if (!res.success || !res.profile) {
        setErrorMsg(res.error || 'Gagal menyimpan rekening bank.');
        return;
      }
      setProfile(res.profile);
      notifySellerPaymentUpdated(res.profile);
      resetBankForm();
      showToast(editingBankId ? 'Rekening bank berhasil diperbarui.' : 'Rekening bank berhasil ditambahkan.');
    } catch {
      setErrorMsg('Gagal menyimpan rekening bank ke server.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleVerifyBank = async (bankId: string) => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await verifySellerBankAccount(sellerIdentifier, bankId, auth);
      if (!res.success || !res.profile) {
        setErrorMsg(res.error || 'Gagal memverifikasi rekening bank.');
        return;
      }
      setProfile(res.profile);
      notifySellerPaymentUpdated(res.profile);
      showToast('Rekening bank berhasil diverifikasi & diaktifkan untuk Marketplace.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleBank = async (bank: SellerBankAccount) => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await toggleSellerBankAccount(sellerIdentifier, bank.id, !bank.isActive, auth);
      if (!res.success || !res.profile) {
        setErrorMsg(res.error || 'Gagal mengubah status rekening bank.');
        return;
      }
      setProfile(res.profile);
      notifySellerPaymentUpdated(res.profile);
      showToast(
        !bank.isActive
          ? `Rekening ${bank.bankName} diaktifkan.`
          : `Rekening ${bank.bankName} dinonaktifkan.`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteBank = async (bankId: string) => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await deleteSellerBankAccount(sellerIdentifier, bankId, auth);
      if (!res.success || !res.profile) {
        setErrorMsg(res.error || 'Gagal menghapus rekening bank.');
        return;
      }
      setProfile(res.profile);
      notifySellerPaymentUpdated(res.profile);
      showToast('Rekening bank dihapus.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveQris = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await upsertSellerQrisConfig(
        sellerIdentifier,
        {
          merchantName: merchantNameInput.trim(),
          merchantId: merchantIdInput.trim().toUpperCase(),
          providerName: 'Integrasi Resmi QRIS Penjual'
        },
        auth
      );
      if (!res.success || !res.profile) {
        setErrorMsg(res.error || 'Gagal menyimpan konfigurasi QRIS penjual.');
        return;
      }
      setProfile(res.profile);
      setShowQrisForm(false);
      notifySellerPaymentUpdated(res.profile);
      showToast('Data QRIS penjual berhasil disimpan. Silakan lakukan verifikasi agar aktif di checkout.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleVerifyQris = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await verifySellerQrisConfig(sellerIdentifier, auth);
      if (!res.success || !res.profile) {
        setErrorMsg(res.error || 'Gagal memverifikasi QRIS penjual.');
        return;
      }
      setProfile(res.profile);
      notifySellerPaymentUpdated(res.profile);
      showToast('QRIS Penjual berhasil diverifikasi & aktif untuk pembayaran Marketplace.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleQris = async () => {
    if (!profile?.qris) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await toggleSellerQrisConfig(sellerIdentifier, !profile.qris.isActive, auth);
      if (!res.success || !res.profile) {
        setErrorMsg(res.error || 'Gagal mengubah status QRIS.');
        return;
      }
      setProfile(res.profile);
      notifySellerPaymentUpdated(res.profile);
      showToast(
        !profile.qris.isActive ? 'QRIS Penjual diaktifkan.' : 'QRIS Penjual dinonaktifkan.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteQris = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await deleteSellerQrisConfig(sellerIdentifier, auth);
      if (!res.success || !res.profile) {
        setErrorMsg(res.error || 'Gagal menghapus QRIS penjual.');
        return;
      }
      setProfile(res.profile);
      setShowQrisForm(false);
      setMerchantNameInput('');
      setMerchantIdInput('');
      notifySellerPaymentUpdated(res.profile);
      showToast('Konfigurasi QRIS penjual dihapus.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    nextStatus: MarketplaceOrderStatus,
    note?: string
  ) => {
    setUpdatingOrderId(orderId);
    setErrorMsg(null);
    try {
      const res = await updateSellerMarketplaceOrderStatus(sellerIdentifier, orderId, nextStatus, auth, note);
      if (!res.success || !res.transaction) {
        setErrorMsg(res.error || 'Gagal memperbarui status pesanan.');
        return;
      }
      setOrders((prev) => prev.map((o) => (o.orderId === orderId ? res.transaction! : o)));
      window.dispatchEvent(new CustomEvent('rekber_tx_updated', { detail: res.transaction }));
      showToast(
        nextStatus === 'completed'
          ? `Pesanan #${orderId} diterima.`
          : nextStatus === 'cancelled'
          ? `Pesanan #${orderId} ditolak.`
          : `Status pesanan #${orderId} diperbarui.`
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 text-center text-xs text-neutral-400">
        Memuat pengaturan pesanan &amp; pembayaran...
      </div>
    );
  }

  const bankAccounts = profile?.bankAccounts || [];
  const qris = profile?.qris || null;

  return (
    <div className="space-y-5 animate-in fade-in">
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

      {/* 1. PESANAN BARU / PERLU DIKIRIM */}
      <div className="p-4 sm:p-5 rounded-2xl bg-neutral-950/90 border border-neutral-800 space-y-3">
        <div>
          <h5 className="text-xs sm:text-sm font-bold text-white">Pesanan Baru/ Perlu Dikirim</h5>
        </div>

        {orders.length === 0 ? (
          <div className="p-5 text-center rounded-xl bg-neutral-900/60 border border-neutral-800 text-xs text-neutral-400">
            Belum ada pesanan baru/ perlu dikirim
          </div>
        ) : (
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {orders.map((order) => {
              const currentStatus: MarketplaceOrderStatus =
                order.sellerOrderStatus ||
                (order.status === 'completed'
                  ? 'completed'
                  : order.status === 'cancelled'
                  ? 'cancelled'
                  : order.step >= 5
                  ? 'shipped'
                  : order.step >= 4
                  ? 'processing_seller'
                  : order.paymentStatus === 'paid' || order.step >= 2
                  ? 'paid'
                  : 'waiting_payment');
              const isAccepted = order.sellerDecision === 'accepted';
              const isRejected =
                order.sellerDecision === 'rejected' || currentStatus === 'cancelled';

              const badgeText = isRejected
                ? 'Pesanan Ditolak'
                : isAccepted
                ? 'Pesanan Diterima'
                : 'Pesanan Baru';
              const badgeClass = isRejected
                ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                : isAccepted
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/30 text-amber-300';

              return (
                <div
                  key={order.orderId}
                  className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 text-xs min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-white">#{order.orderId}</span>
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badgeClass}`}>
                        {badgeText}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-400 font-bold">
                        Rp {order.totalAmount.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-300 truncate">
                      {order.geckoNames.join(', ')} · Pembeli: {order.buyerName}
                    </p>
                    <p className="text-[10px] text-neutral-400">
                      Metode:{' '}
                      {order.paymentMethod === 'bank'
                        ? `Transfer ${order.sellerBankAccount?.bankName || order.paymentBankName || 'Bank Penjual'}`
                        : order.paymentMethod === 'qris'
                        ? `QRIS ${order.sellerQrisInfo?.merchantName || 'Penjual'}`
                        : 'Menunggu pilihan metode'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <button
                      type="button"
                      disabled={updatingOrderId === order.orderId || isAccepted}
                      onClick={() =>
                        void handleUpdateOrderStatus(
                          order.orderId,
                          'completed',
                          'Pesanan diterima oleh penjual'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      Pesanan Diterima
                    </button>
                    <button
                      type="button"
                      disabled={updatingOrderId === order.orderId || isRejected}
                      onClick={() =>
                        void handleUpdateOrderStatus(
                          order.orderId,
                          'cancelled',
                          'Pesanan ditolak oleh penjual'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      Pesanan Ditolak
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. REKENING TRANSFER BANK */}
      <div className="p-4 sm:p-5 rounded-2xl bg-neutral-950/90 border border-neutral-800 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h5 className="text-xs sm:text-sm font-bold text-white">Rekening Transfer Bank</h5>
          </div>
          {!showBankForm && (
            <button
              type="button"
              onClick={() => {
                resetBankForm();
                setShowBankForm(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold cursor-pointer"
            >
              + Rekening Bank
            </button>
          )}
        </div>

        {showBankForm && (
          <form onSubmit={handleSubmitBank} className="p-3.5 rounded-xl bg-neutral-900 border border-neutral-700 space-y-3">
            <div className="text-xs font-bold text-emerald-400">
              {editingBankId ? 'Ubah Rekening Bank' : 'Tambah Rekening Bank Baru'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">Nama Bank *</label>
                <select
                  value={bankNameInput}
                  onChange={(e) => setBankNameInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  {SUPPORTED_SELLER_BANKS.map((bank) => (
                    <option key={bank} value={bank}>
                      {bank}
                    </option>
                  ))}
                  <option value="LAINNYA">Bank Lainnya...</option>
                </select>
                {bankNameInput === 'LAINNYA' && (
                  <input
                    type="text"
                    required
                    value={customBankName}
                    onChange={(e) => setCustomBankName(e.target.value)}
                    placeholder="Nama Bank"
                    className="mt-1.5 w-full px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">Nomor Rekening *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={accountNumberInput}
                  onChange={(e) => setAccountNumberInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="Contoh: 3150884412"
                  className="w-full px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-neutral-400 mb-1">Nama Pemilik Rekening *</label>
                <input
                  type="text"
                  required
                  value={accountHolderInput}
                  onChange={(e) => setAccountHolderInput(e.target.value)}
                  placeholder="Nama sesuai buku tabungan"
                  className="w-full px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetBankForm}
                className="px-3 py-1.5 rounded-lg bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isSaving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        )}

        {bankAccounts.length === 0 ? (
          <div className="p-6 text-center rounded-xl bg-neutral-900/60 border border-neutral-800 text-xs text-neutral-400">
            Belum ada rekening bank terdaftar.
          </div>
        ) : (
          <div className="space-y-2.5">
            {bankAccounts.map((bank) => (
              <div
                key={bank.id}
                className="p-3.5 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-white">{bank.bankName}</span>
                    <span className="font-mono text-xs font-bold text-emerald-400">{bank.accountNumber}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        bank.isActive
                          ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40'
                          : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                      }`}
                    >
                      {bank.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-300">a.n. {bank.accountHolder}</p>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  {!bank.isVerified && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void handleVerifyBank(bank.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      Verifikasi
                    </button>
                  )}
                  {bank.isVerified && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void handleToggleBank(bank)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer disabled:opacity-50 ${
                        bank.isActive
                          ? 'bg-neutral-800 border-neutral-700 text-neutral-200 hover:bg-neutral-700'
                          : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                      }`}
                    >
                      {bank.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleOpenEditBank(bank)}
                    className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 cursor-pointer"
                    title="Ubah Rekening"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handleDeleteBank(bank.id)}
                    className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                    title="Hapus Rekening"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. QRIS */}
      <div className="p-4 sm:p-5 rounded-2xl bg-neutral-950/90 border border-neutral-800 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <h5 className="text-xs sm:text-sm font-bold text-white">QRIS</h5>
            {qris && (
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                  qris.isActive
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40'
                    : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                }`}
              >
                {qris.isActive ? 'Aktif' : 'Nonaktif'}
              </span>
            )}
          </div>
          {!showQrisForm && !qris && (
            <button
              type="button"
              onClick={() => setShowQrisForm(true)}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold cursor-pointer"
            >
              + QRIS
            </button>
          )}
        </div>

        {!qris && !showQrisForm ? (
          <div className="p-6 text-center rounded-xl bg-neutral-900/60 border border-neutral-800 text-xs text-neutral-400">
            Belum ada QRIS yang terhubung
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
            <form onSubmit={handleSaveQris} className="md:col-span-2 p-3.5 rounded-xl bg-neutral-900 border border-neutral-800 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Nama Merchant QRIS *</label>
                  <input
                    type="text"
                    required
                    value={merchantNameInput}
                    onChange={(e) => setMerchantNameInput(e.target.value)}
                    placeholder="Contoh: OMAH REPTILE MALANG"
                    className="w-full px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Identitas Merchant (NMID / ID) *</label>
                  <input
                    type="text"
                    required
                    value={merchantIdInput}
                    onChange={(e) => setMerchantIdInput(e.target.value.toUpperCase())}
                    placeholder="Contoh: ID1026078429101"
                    className="w-full px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {!qris && (
                    <button
                      type="button"
                      onClick={() => setShowQrisForm(false)}
                      className="px-3.5 py-2 rounded-lg bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {qris ? 'Perbarui QRIS' : 'Simpan'}
                  </button>
                  {qris && !qris.isVerified && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void handleVerifyQris()}
                      className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Verifikasi QRIS
                    </button>
                  )}
                  {qris && qris.isVerified && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void handleToggleQris()}
                      className="px-3.5 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {qris.isActive ? 'Nonaktifkan QRIS' : 'Aktifkan QRIS'}
                    </button>
                  )}
                </div>

                {qris && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handleDeleteQris()}
                    className="w-full py-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-bold cursor-pointer disabled:opacity-50 text-center"
                  >
                    Hapus QRIS
                  </button>
                )}
              </div>
            </form>

            <div className="p-3.5 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col items-center text-center space-y-2">
              {qris && previewQrDataUrl ? (
                <>
                  <div className="bg-white p-2 rounded-xl">
                    <img src={previewQrDataUrl} alt="QRIS Toko Penjual" className="w-32 h-32 object-contain" />
                  </div>
                  <div className="text-[11px] font-bold text-white">{qris.merchantName}</div>
                  <div className="text-[10px] font-mono text-emerald-400">{qris.merchantId}</div>
                </>
              ) : (
                <div className="py-8 text-[11px] text-neutral-500">
                  Belum ada QRIS yang terhubung
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
