import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  QrCode,
  RefreshCw
} from 'lucide-react';
import { RekberPaymentMethod, calculateRekberPaymentTotals } from '../utils/rekberPricing';
import {
  RekberPaymentRequest,
  RekberTransaction,
  saveActiveRekberTransaction
} from '../utils/rekberStorage';
import {
  PublicSellerCheckoutBank,
  PublicSellerCheckoutMethods,
  buildSellerDynamicQrisPayload,
  getMarketplaceOrderStatusLabel
} from '../utils/sellerPaymentConfig';
import {
  confirmMarketplacePayment,
  createMarketplacePaymentRequest,
  fetchMarketplacePaymentStatus,
  fetchPublicSellerCheckoutMethods
} from '../utils/sellerPaymentApi';

interface MarketplacePaymentPanelProps {
  transaction: RekberTransaction;
  sellerPhone?: string;
  onTransactionUpdated?: (updated: RekberTransaction) => void;
}

export const MarketplacePaymentPanel: React.FC<MarketplacePaymentPanelProps> = ({
  transaction,
  sellerPhone,
  onTransactionUpdated
}) => {
  const pricing = calculateRekberPaymentTotals({
    subtotal: transaction.subtotal,
    shippingFee: transaction.shippingFee,
    rekberFee: 0,
    serviceFee: transaction.serviceFee || 0
  });
  const totalAmount = pricing.totalAmount;

  const [liveTx, setLiveTx] = useState<RekberTransaction>(transaction);
  const [sellerMethods, setSellerMethods] = useState<PublicSellerCheckoutMethods | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<RekberPaymentMethod>(
    transaction.paymentMethod || 'qris'
  );
  const [selectedBankId, setSelectedBankId] = useState<string>(
    transaction.sellerBankAccount?.id || transaction.sellerPaymentAccountId || ''
  );
  const [paymentRequest, setPaymentRequest] = useState<RekberPaymentRequest | undefined>(
    transaction.paymentRequest
  );
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [isLoadingMethods, setIsLoadingMethods] = useState<boolean>(true);
  const [isLoadingGateway, setIsLoadingGateway] = useState<boolean>(false);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedNominal, setCopiedNominal] = useState(false);
  const [copiedRek, setCopiedRek] = useState(false);

  const isPaid =
    liveTx.paymentStatus === 'paid' ||
    liveTx.buyerHasConfirmedPaid ||
    liveTx.sellerOrderStatus === 'paid' ||
    liveTx.sellerOrderStatus === 'processing_seller' ||
    liveTx.sellerOrderStatus === 'shipped' ||
    liveTx.sellerOrderStatus === 'completed' ||
    liveTx.step >= 2;

  const applyServerUpdate = useCallback(
    (
      nextTx?: RekberTransaction,
      nextPaymentReq?: RekberPaymentRequest,
      nextMethods?: PublicSellerCheckoutMethods
    ) => {
      if (nextMethods) setSellerMethods(nextMethods);
      if (nextPaymentReq) setPaymentRequest(nextPaymentReq);
      if (nextTx) {
        setLiveTx(nextTx);
        saveActiveRekberTransaction(nextTx);
        onTransactionUpdated?.(nextTx);
      }
    },
    [onTransactionUpdated]
  );

  // 1. Load seller verified+active payment methods (initial + auto-refresh when seller verifies)
  const loadCheckoutMethods = useCallback(
    async (silent = false) => {
      if (!silent) {
        setIsLoadingMethods(true);
        setErrorMsg(null);
      }
      try {
        const res = await fetchPublicSellerCheckoutMethods({
          sellerId: liveTx.sellerId,
          sellerFarmName: liveTx.sellerFarmName,
          sellerName: liveTx.sellerName
        });
        if (res.success && res.methods) {
          setSellerMethods(res.methods);
          const hasQris = Boolean(res.methods.qris);
          const hasBank = res.methods.bankAccounts.length > 0;
          if (!isPaid) {
            setSelectedMethod((prev) => {
              if (prev === 'qris' && !hasQris && hasBank) return 'bank';
              if (prev === 'bank' && !hasBank && hasQris) return 'qris';
              return prev;
            });
          }
          if (hasBank) {
            setSelectedBankId((prev) => {
              if (prev && res.methods!.bankAccounts.some((b) => b.id === prev)) return prev;
              return res.methods!.bankAccounts[0].id;
            });
          }
        }
      } catch {
        if (!silent) setErrorMsg('Gagal memuat metode pembayaran milik penjual.');
      } finally {
        if (!silent) setIsLoadingMethods(false);
      }
    },
    [liveTx.sellerId, liveTx.sellerFarmName, liveTx.sellerName, isPaid]
  );

  useEffect(() => {
    void loadCheckoutMethods(false);
  }, [loadCheckoutMethods, transaction.orderId]);

  useEffect(() => {
    if (isPaid) return;
    const handleRefresh = () => {
      void loadCheckoutMethods(true);
    };
    const timer = setInterval(handleRefresh, 3000);
    window.addEventListener('focus', handleRefresh);
    window.addEventListener('seller_payment_profile_updated', handleRefresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', handleRefresh);
      window.removeEventListener('seller_payment_profile_updated', handleRefresh);
    };
  }, [isPaid, loadCheckoutMethods]);

  const hasVerifiedQris = Boolean(sellerMethods?.qris || liveTx.sellerQrisInfo);
  const bankOptions: PublicSellerCheckoutBank[] = sellerMethods?.bankAccounts || [];
  const activeBank: PublicSellerCheckoutBank | undefined =
    bankOptions.find((b) => b.id === selectedBankId) ||
    bankOptions[0] ||
    (liveTx.sellerBankAccount
      ? {
          id: liveTx.sellerBankAccount.id,
          bankName: liveTx.sellerBankAccount.bankName,
          accountNumber: liveTx.sellerBankAccount.accountNumber,
          accountHolder: liveTx.sellerBankAccount.accountHolder,
          isVerified: true
        }
      : undefined);

  // 2. Create / synchronize dynamic Marketplace payment request to backend (auto-recorded for Monitoring User)
  const syncPaymentRequest = useCallback(
    async (method: RekberPaymentMethod, bankId?: string) => {
      if (totalAmount <= 0 || isLoadingMethods) return;
      if (method === 'qris' && !sellerMethods?.qris && !isPaid) return;
      if (method === 'bank' && bankOptions.length === 0 && !isPaid) return;

      setIsLoadingGateway(true);
      setErrorMsg(null);
      try {
        const res = await createMarketplacePaymentRequest({
          orderId: transaction.orderId,
          method,
          bankId,
          transactionSnapshot: {
            ...liveTx,
            sourceType: 'marketplace',
            rekberFee: 0,
            subtotal: pricing.subtotal,
            shippingFee: pricing.shippingFee,
            serviceFee: pricing.serviceFee,
            totalAmount
          }
        });
        if (!res.success) {
          setErrorMsg(res.error || 'Gagal menyiapkan pembayaran Marketplace.');
        } else {
          applyServerUpdate(res.transaction, res.paymentRequest, res.sellerMethods);
        }
      } catch {
        setErrorMsg('Gagal terhubung ke server pembayaran Marketplace.');
      } finally {
        setIsLoadingGateway(false);
      }
    },
    [
      totalAmount,
      isLoadingMethods,
      sellerMethods?.qris,
      bankOptions.length,
      isPaid,
      transaction.orderId,
      liveTx,
      pricing.subtotal,
      pricing.shippingFee,
      pricing.serviceFee,
      applyServerUpdate
    ]
  );

  useEffect(() => {
    if (isLoadingMethods) return;
    if (isPaid) return;
    if (selectedMethod === 'qris' && !sellerMethods?.qris) return;
    if (selectedMethod === 'bank' && !activeBank) return;
    void syncPaymentRequest(selectedMethod, activeBank?.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoadingMethods, selectedMethod, sellerMethods?.qris?.id, activeBank?.id, totalAmount]);

  // 3. Render seller dynamic QRIS image locally (NO GeckoHub.Id QRIS image!)
  useEffect(() => {
    let active = true;
    if (selectedMethod !== 'qris') {
      setQrDataUrl(null);
      return;
    }
    const qrisSource = liveTx.sellerQrisInfo || sellerMethods?.qris;
    if (!qrisSource) {
      setQrDataUrl(null);
      return;
    }
    const payload =
      paymentRequest?.qrisString ||
      buildSellerDynamicQrisPayload({
        merchantName: qrisSource.merchantName,
        merchantId: qrisSource.merchantId,
        orderId: transaction.orderId,
        amount: totalAmount,
        gatewayRef: paymentRequest?.gatewayRef
      });

    QRCode.toDataURL(payload, { width: 220, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [
    selectedMethod,
    paymentRequest?.qrisString,
    paymentRequest?.gatewayRef,
    liveTx.sellerQrisInfo,
    sellerMethods?.qris,
    transaction.orderId,
    totalAmount
  ]);

  // 4. Poll webhook / status updates every 4s while waiting for payment
  useEffect(() => {
    if (isPaid) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetchMarketplacePaymentStatus(transaction.orderId);
        if (res.success && res.transaction) {
          const remotePaid =
            res.transaction.paymentStatus === 'paid' || res.transaction.buyerHasConfirmedPaid;
          if (remotePaid) {
            applyServerUpdate(res.transaction, res.paymentRequest, res.sellerMethods);
          }
        }
      } catch {}
    }, 4000);
    return () => clearInterval(timer);
  }, [isPaid, transaction.orderId, applyServerUpdate]);

  const handleConfirmPayment = async () => {
    if (isConfirming || isPaid) return;
    setIsConfirming(true);
    setErrorMsg(null);
    try {
      const res = await confirmMarketplacePayment({
        orderId: transaction.orderId,
        method: selectedMethod,
        bankId: selectedMethod === 'bank' ? activeBank?.id : undefined,
        amount: totalAmount,
        gatewayRef: paymentRequest?.gatewayRef
      });
      if (!res.success || !res.transaction) {
        setErrorMsg(res.error || 'Gagal mengonfirmasi pembayaran.');
        return;
      }
      applyServerUpdate(res.transaction, res.paymentRequest, res.sellerMethods);
      window.dispatchEvent(new CustomEvent('rekber_tx_updated', { detail: res.transaction }));
    } catch {
      setErrorMsg('Gagal mengonfirmasi pembayaran ke server.');
    } finally {
      setIsConfirming(false);
    }
  };

  const handleCopy = (text: string, type: 'nominal' | 'rek') => {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    if (type === 'nominal') {
      setCopiedNominal(true);
      setTimeout(() => setCopiedNominal(false), 2000);
    } else {
      setCopiedRek(true);
      setTimeout(() => setCopiedRek(false), 2000);
    }
  };

  const resolvedPhoneDigits = String(sellerPhone || liveTx.sellerPhone || '08123456789')
    .replace(/\D/g, '')
    .replace(/^0/, '62');
  const sellerWaUrl = `https://wa.me/${resolvedPhoneDigits}?text=${encodeURIComponent(
    `Halo ${liveTx.sellerFarmName || liveTx.sellerName}, saya telah melakukan pembayaran pesanan Marketplace #${liveTx.orderId} sebesar Rp ${totalAmount.toLocaleString('id-ID')}. Mohon diproses, terima kasih!`
  )}`;

  const qrisMeta = liveTx.sellerQrisInfo || sellerMethods?.qris;
  const orderStatusLabel = getMarketplaceOrderStatusLabel(
    liveTx.sellerOrderStatus || (isPaid ? 'paid' : 'waiting_payment')
  );

  return (
    <div className="p-4 bg-neutral-950 border border-emerald-500/30 rounded-2xl max-w-xl mx-auto space-y-4 text-left">
      {/* Header Centered */}
      <div className="flex flex-col items-center text-center">
        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
          Pembayaran ke Penjual
        </span>
        <span className="text-[11px] text-neutral-400 mt-0.5">
          {liveTx.sellerFarmName || liveTx.sellerName} ·{' '}
          <span className={isPaid ? 'text-emerald-400 font-bold' : 'text-amber-300 font-semibold'}>
            {orderStatusLabel}
          </span>
        </span>
      </div>

      {/* Selector Tab: QRIS vs Transfer Bank */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={isPaid || !hasVerifiedQris}
          onClick={() => setSelectedMethod('qris')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 ${
            selectedMethod === 'qris'
              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
              : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white'
          }`}
        >
          <QrCode className="w-4 h-4" />
          <span>QRIS</span>
        </button>
        <button
          type="button"
          disabled={isPaid || (!activeBank && bankOptions.length === 0)}
          onClick={() => setSelectedMethod('bank')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 ${
            selectedMethod === 'bank'
              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
              : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Transfer Bank</span>
        </button>
      </div>

      {/* Total Pembayaran Otomatis */}
      <div className="p-3 rounded-xl bg-neutral-900 border border-emerald-500/30 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[10px] uppercase tracking-wider text-neutral-400 block whitespace-nowrap">
            Total Pembayaran
          </span>
          <span className="text-sm sm:text-lg font-black font-mono text-emerald-400 tabular-nums whitespace-nowrap block">
            Rp {totalAmount.toLocaleString('id-ID')}
          </span>
        </div>
        <button
          type="button"
          onClick={() => handleCopy(String(totalAmount), 'nominal')}
          className="px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
        >
          {copiedNominal ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedNominal ? 'Tersalin' : 'Salin Nominal'}</span>
        </button>
      </div>

      {isLoadingMethods ? (
        <div className="p-6 text-center text-xs text-neutral-400 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
          <span>Memuat rekening &amp; QRIS terverifikasi milik penjual...</span>
        </div>
      ) : !hasVerifiedQris && !activeBank ? (
        <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 space-y-3 text-xs text-amber-200">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-justify leading-relaxed">
              Metode pembayaran belum tersedia. Silahkan Hubungi Penjual via WhatsApp
            </p>
          </div>
          <a
            href={sellerWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-xs flex items-center justify-center cursor-pointer"
          >
            Chat Whatsapp
          </a>
        </div>
      ) : selectedMethod === 'qris' && qrisMeta ? (
        /* QRIS DINAMIS MILIK PENJUAL (TANPA KOLOM REKENING BANK & TANPA QRIS GECKOHUB.ID) */
        <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 space-y-3 text-center">
          <div className="space-y-0.5">
            <div className="text-xs font-black text-emerald-400">
              QRIS {qrisMeta.merchantName}
            </div>
            <div className="text-[11px] font-mono text-neutral-400">
              ID Merchant: <strong className="text-neutral-200">{qrisMeta.merchantId}</strong>
            </div>
          </div>

          <div className="flex justify-center">
            {isLoadingGateway || !qrDataUrl ? (
              <div className="w-48 h-48 rounded-2xl bg-neutral-950 border border-neutral-800 flex items-center justify-center text-xs text-neutral-400 gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                <span>Membuat QRIS...</span>
              </div>
            ) : (
              <div className="bg-white p-3 rounded-2xl shadow-lg">
                <img
                  src={qrDataUrl}
                  alt={`QRIS ${qrisMeta.merchantName}`}
                  className="w-44 h-44 object-contain"
                />
              </div>
            )}
          </div>

          <p className="text-[11px] text-neutral-300 leading-relaxed text-justify">
            Scan menggunakan e-wallet atau mobile banking. Nominal tidak perlu diketik manual karena nominal transaksi Rp {totalAmount.toLocaleString('id-ID')} sudah otomatis terisi ke QRIS penjual.
          </p>

          {!isPaid && (
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                disabled={isConfirming || isLoadingGateway}
                onClick={() => void handleConfirmPayment()}
                className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-xs cursor-pointer disabled:opacity-50"
              >
                {isConfirming ? 'Memverifikasi...' : 'Saya Sudah Bayar via QRIS'}
              </button>
              <button
                type="button"
                onClick={() => void syncPaymentRequest('qris')}
                className="px-3 py-2.5 bg-neutral-950 border border-neutral-700 hover:border-emerald-500/40 text-neutral-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Cek Status</span>
              </button>
            </div>
          )}
        </div>
      ) : activeBank ? (
        /* TRANSFER BANK KE REKENING MILIK PENJUAL */
        <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 space-y-3">
          {bankOptions.length > 1 && !isPaid && (
            <div className="flex flex-wrap gap-1.5">
              {bankOptions.map((bank) => (
                <button
                  key={bank.id}
                  type="button"
                  onClick={() => setSelectedBankId(bank.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                    activeBank.id === bank.id
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                  }`}
                >
                  {bank.bankName}
                </button>
              ))}
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-800">
              <span className="text-xs font-bold text-emerald-400">
                Rekening Tujuan Penjual
              </span>
              <button
                type="button"
                onClick={() => handleCopy(activeBank.accountNumber, 'rek')}
                className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {copiedRek ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedRek ? 'Tersalin' : 'Salin Nomor Rekening'}</span>
              </button>
            </div>

            <div className="space-y-1.5 text-xs">
              <div>
                <span className="text-[10px] text-neutral-400 block">Nama Bank</span>
                <span className="font-bold text-white">{activeBank.bankName}</span>
              </div>
              <div>
                <span className="text-[10px] text-neutral-400 block">Nomor Rekening</span>
                <span className="font-mono font-bold text-emerald-400 text-sm">
                  {activeBank.accountNumber}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-neutral-400 block">Nama Pemilik Rekening</span>
                <span className="font-semibold text-neutral-200">{activeBank.accountHolder}</span>
              </div>
            </div>
          </div>

          {!isPaid && (
            <button
              type="button"
              disabled={isConfirming || isLoadingGateway}
              onClick={() => void handleConfirmPayment()}
              className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-xs cursor-pointer disabled:opacity-50"
            >
              {isConfirming ? 'Mengonfirmasi...' : `Sudah Transfer ke ${activeBank.bankName}`}
            </button>
          )}
        </div>
      ) : null}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {isPaid && (
        <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 space-y-3">
          <div className="flex items-start gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-justify leading-relaxed">
              Pembayaran Rp{totalAmount.toLocaleString('id-ID')} berhasil. Transaksi diperbarui otomatis
            </p>
          </div>
          <a
            href={sellerWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-xs flex items-center justify-center cursor-pointer"
          >
            Chat Whatsapp
          </a>
        </div>
      )}
    </div>
  );
};
